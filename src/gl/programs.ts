import { breathe } from "@/lib/slices";

export type ProgramSource = readonly [vertex: string, fragment: string];

/** Linked programs that no one is using, per context. They survive route changes and end with the context. */
const spare = new WeakMap<WebGL2RenderingContext, Map<string, WebGLProgram>>();
const keyOf = (vertex: string, fragment: string) => vertex + "\0" + fragment;

function shelf(gl: WebGL2RenderingContext) {
  let programs = spare.get(gl);
  if (!programs) {
    spare.set(gl, programs = new Map());
    gl.canvas.addEventListener("webglcontextlost", () => spare.delete(gl), { once: true });
  }
  return programs;
}

/** A program that is already linked for these sources. The caller owns it until it gives it back or deletes it. */
export function takeProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const programs = spare.get(gl), key = keyOf(vertex, fragment), program = programs?.get(key);
  programs?.delete(key);
  return program;
}

/** A linked program, taken from the shelf or compiled now. Throws with the driver's message when it does not link. */
export function linkProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const ready = takeProgram(gl, vertex, fragment);
  if (ready) return ready;
  const program = startLink(gl, vertex, fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(message ?? "A shader program failed to link.");
  }
  return program;
}

function startLink(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  return program;
}

export function returnProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string, program: WebGLProgram) {
  const key = keyOf(vertex, fragment);
  if (gl.isContextLost() || shelf(gl).has(key)) gl.deleteProgram(program);
  else shelf(gl).set(key, program);
}

/**
 * Links programs without waiting for the driver. Asking a new program for its status blocks the main thread until it
 * has compiled, which takes most of a second on a first visit. Programs that fail are left to their owner to report.
 */
export async function linkAhead(gl: WebGL2RenderingContext, sources: readonly ProgramSource[]) {
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  if (!parallel || gl.isContextLost()) return;
  const started = sources.filter(source => !spare.get(gl)?.has(keyOf(...source)))
    .map(source => ({ source, program: startLink(gl, ...source) }));
  for (const { source, program } of started) {
    while (!gl.isContextLost() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) await breathe();
    if (gl.isContextLost()) return;
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) returnProgram(gl, ...source, program);
    else gl.deleteProgram(program);
  }
}

/** Resolves when the GPU has finished what was submitted so far, without blocking on it. */
export async function gpuDone(gl: WebGL2RenderingContext) {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) return;
  gl.flush();
  while (!gl.isContextLost() && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) await breathe();
  gl.deleteSync(fence);
}

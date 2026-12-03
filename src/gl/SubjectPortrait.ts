import { renderStats } from "@/lib/performance";
import speckle from "./shaders/speckle.frag";

const vertex = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(uv * 2. - 1., 0., 1.);
}`;

const fragment = `#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
out vec4 color;
uniform sampler2D photo;
uniform vec2 crop;
uniform float reveal;
${speckle}

float bayer8(ivec2 cell) {
  int threshold = 0;
  for (int i = 0; i < 3; i++) {
    ivec2 bit = (cell >> i) & 1;
    threshold = threshold * 4 + ((bit.x ^ bit.y) * 2 + bit.y);
  }
  return (float(threshold) + .5) / 64.;
}

void main() {
  vec2 at = (vec2(uv.x, 1.-uv.y)-.5)*crop+.5;
  vec3 subject = texture(photo, at).rgb;
  float luminance = dot(subject, vec3(.299,.587,.114));
  float bit = step(bayer8(ivec2(gl_FragCoord.xy)), luminance);
  vec3 dithered = mix(vec3(.055,.051,.059), vec3(.929,.925,.906), bit);
  float front = uv.x*.79 + randFibo(floor(gl_FragCoord.xy))*.21;
  float mask = step(front, reveal);
  color = vec4(mix(dithered, subject, mask), clamp(.72 + reveal * 1.12, 0., 1.));
}`;

export function createSubjectPortrait(canvas: HTMLCanvasElement, image: HTMLImageElement) {
  const gl = canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  if (!gl) return;
  const program = gl.createProgram()!;
  const texture = gl.createTexture()!;
  const dispose = () => { gl.deleteTexture(texture); gl.deleteProgram(program); };
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { dispose(); return; }
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); }
  catch { dispose(); return; }
  const crop = gl.getUniformLocation(program,"crop");
  const reveal = gl.getUniformLocation(program,"reveal");

  return {
    draw(progress: number) {
      if (gl.isContextLost()) return false;
      const width = Math.max(1, Math.min(512, canvas.clientWidth));
      const height = Math.max(1, Math.round(width * canvas.clientHeight / Math.max(1, canvas.clientWidth)));
      if (width !== canvas.width || height !== canvas.height) {
        canvas.width = width;
        canvas.height = height;
      }
      const ratio = width / height / (image.naturalWidth / image.naturalHeight);
      gl.uniform2f(crop, Math.min(1, ratio), Math.min(1, 1 / ratio));
      gl.uniform1f(reveal, progress);
      gl.viewport(0, 0, width, height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      renderStats.calls++;
      renderStats.triangles++;
      return true;
    },
    dispose,
  };
}

const vertex = `
attribute vec4 targets;
attribute vec3 tone;
uniform float time;
uniform float density;
varying vec3 color;
varying float opacity;

void main() {
  float seed = fract(sin(dot(targets.xy, vec2(12.9898, 78.233)) + targets.z) * 43758.5453);
  float edge = clamp(tone.z, 0., 1.);
  float progress = smoothstep(.17 + seed * .13, .77 + (1. - edge) * .10, time);
  float drift = sin(progress * 3.14159);
  vec2 direction = vec2(0.22 + seed * .11, (seed - .63) * .28);
  vec2 point = mix(targets.xy, targets.zw, progress)
    + drift * direction + vec2(0., cos(seed * 47. + time * 8.) * .042 * drift);
  gl_Position = vec4(point.x * 2. - 1., 1. - point.y * 2., 0., 1.);
  gl_PointSize = density * (mix(1.1, 2.3, seed) + progress * (.24 + .46 * edge));
  vec3 ink = vec3(.94, .92, .89);
  vec3 portrait = mix(max(vec3(.32), tone.x * ink), ink, .25 + .35 * edge);
  color = mix(mix(ink, vec3(.92, .03, .15), tone.y), portrait, progress);
  opacity = (1. - smoothstep(.91, 1., time)) * mix(.55, .86, seed);
}`;

const fragment = `
precision mediump float;
varying vec3 color;
varying float opacity;
void main() {
  float grain = 1. - smoothstep(.22, .5, length(gl_PointCoord - .5));
  gl_FragColor = vec4(color, opacity * grain);
}`;

function rasterize(image: HTMLImageElement, width: number, height: number, box: DOMRect, cover: boolean) {
  const sample = document.createElement("canvas");
  const resolution = Math.min(1, 740 / Math.max(width, height));
  sample.width = Math.max(1, Math.round(width * resolution));
  sample.height = Math.max(1, Math.round(height * resolution));
  const context = sample.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Canvas 2D unavailable");
  const fit = cover ? Math.max : Math.min;
  const scale = fit(box.width / image.naturalWidth, box.height / image.naturalHeight);
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  context.scale(sample.width / width, sample.height / height);
  context.beginPath();
  context.rect(box.x, box.y, box.width, box.height);
  context.clip();
  context.drawImage(image, box.x + (box.width - drawWidth) / 2,
    box.y + (box.height - drawHeight) / 2, drawWidth, drawHeight);
  const pixels = context.getImageData(0, 0, sample.width, sample.height).data;
  const indices: number[] = [];
  for (let index = 0; index < pixels.length; index += 4) {
    if (pixels[index + 3] > 110) indices.push(index);
  }
  if (!indices.length) throw new Error("Particle target is empty");
  return { pixels, indices, width: sample.width, height: sample.height };
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("Could not allocate shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    throw new Error("Could not compile particle shader");
  }
  return shader;
}

export function makeParticles(
  canvas: HTMLCanvasElement,
  mark: HTMLImageElement,
  cutout: HTMLImageElement,
  canvasBox: DOMRect,
  portraitBox: DOMRect,
) {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: false,
    premultipliedAlpha: false,
    powerPreference: "low-power",
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) throw new Error("Suitable WebGL context unavailable");

  const { width, height } = canvasBox;
  const density = Math.min(devicePixelRatio || 1, innerWidth <= 700 ? 1.25 : 1.5);
  const markWidth = Math.min(width * .32, 255);
  const start = rasterize(mark, width, height,
    new DOMRect((width - markWidth) / 2, height * .45, markWidth, height * .12), false);
  const end = rasterize(cutout, width, height, portraitBox, true);
  const count = innerWidth <= 700 ? 4600 : 10500;
  const values = new Float32Array(count * 7);
  let seed = 41;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    const a = start.indices[Math.floor(random() * start.indices.length)];
    const b = end.indices[Math.floor(random() * end.indices.length)];
    const x = (b / 4) % end.width;
    const y = Math.floor(b / 4 / end.width);
    const edge = x < 3 || y < 3 || x >= end.width - 3 || y >= end.height - 3 ||
      end.pixels[b - 12 + 3] < 110 || end.pixels[b + 12 + 3] < 110 ||
      end.pixels[b - end.width * 12 + 3] < 110 || end.pixels[b + end.width * 12 + 3] < 110;
    values.set([
      (((a / 4) % start.width) + random()) / start.width,
      (Math.floor(a / 4 / start.width) + random()) / start.height,
      (x + random()) / end.width,
      (y + random()) / end.height,
      (end.pixels[b] * .21 + end.pixels[b + 1] * .72 + end.pixels[b + 2] * .07) / 255,
      Math.max(0, start.pixels[a] - start.pixels[a + 1]) / 255,
      Number(edge),
    ], i * 7);
  }

  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  let vs: WebGLShader | undefined;
  let fs: WebGLShader | undefined;
  const dispose = () => {
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
  };
  try {
    if (!program || !buffer) throw new Error("WebGL allocation failed");
    vs = compile(gl, gl.VERTEX_SHADER, vertex);
    fs = compile(gl, gl.FRAGMENT_SHADER, fragment);
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("Particle program failed to link");
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, values, gl.STATIC_DRAW);
    const target = gl.getAttribLocation(program, "targets");
    const tone = gl.getAttribLocation(program, "tone");
    gl.enableVertexAttribArray(target);
    gl.enableVertexAttribArray(tone);
    gl.vertexAttribPointer(target, 4, gl.FLOAT, false, 28, 0);
    gl.vertexAttribPointer(tone, 3, gl.FLOAT, false, 28, 16);
    gl.uniform1f(gl.getUniformLocation(program, "density"), density);
    const time = gl.getUniformLocation(program, "time");
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return {
      dispose,
      draw(progress: number) {
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(time, progress);
        gl.drawArrays(gl.POINTS, 0, count);
      },
    };
  } catch (error) {
    dispose();
    throw error;
  }
}

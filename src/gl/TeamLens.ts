import { renderStats } from "@/lib/performance";

// Every DOM portrait is centre-cropped into one slot. Sampling is clamped to its
// texel centres so even a partial block at the right edge cannot bleed across slots.
const vertex = `#version 300 es
uniform vec2 viewport;
uniform vec4 rect;
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 position = (rect.xy + rect.zw * uv) / viewport;
  gl_Position = vec4(position * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
}`;
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D atlas;
uniform vec2 slot, layoutSize, textureRes, pointer;
uniform vec4 rect;
uniform float restSize, entry, hasPointer, radius, pathFocus, edge;
vec4 sampleGrid(float pixelSize) {
  if (pixelSize <= 1.) return texture(atlas, (slot + clamp(uv, .5 / textureRes, 1. - .5 / textureRes)) / layoutSize);
  vec2 gridRes = textureRes / pixelSize;
  vec2 snapped = (floor(uv * gridRes) + .5) / gridRes;
  vec2 halfTexel = .5 / textureRes;
  return texture(atlas, (slot + clamp(snapped, halfTexel, 1.-halfTexel)) / layoutSize);
}
void main() {
  float d = distance(rect.xy + uv * rect.zw, pointer);
  float lens = mix(1., 40., smoothstep(radius, radius * 2.3, d));
  float size = mix(64., mix(restSize, lens, hasPointer), entry);
  size = mix(size, min(size, mix(1., 40., smoothstep(.04, .85, edge))), pathFocus);
  vec4 pixel;
  if (hasPointer > .5 && size > 1. && size < 40.) {
    float low = exp2(floor(log2(size)));
    float high = min(40., low * 2.);
    pixel = mix(sampleGrid(low), sampleGrid(high), smoothstep(low, high, size));
  } else {
    pixel = sampleGrid(size);
  }
  float gray = (dot(pixel.rgb, vec3(.2126,.7152,.0722)) - .5) * 1.06 + .5;
  // The focused pixels expose the native-resolution image below this buffer.
  float alpha = smoothstep(1., 2., size);
  color = vec4(mix(vec3(21.,19.,23.)/255., vec3(gray), pixel.a) * alpha, alpha);
}`;

export function createTeamLens(canvas: HTMLCanvasElement, images: HTMLImageElement[]) {
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false, stencil: false, desynchronized: true });
  if (!gl || !images.length) return;
  const program = gl.createProgram()!;
  const texture = gl.createTexture();
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    gl!.deleteProgram(program);
    gl!.deleteTexture(texture);
  }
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
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const rect = uniform("rect"), slot = uniform("slot"), rest = uniform("restSize");
  const viewport = uniform("viewport"), pointer = uniform("pointer"), active = uniform("hasPointer");
  const entry = uniform("entry"), radius = uniform("radius"), edge = uniform("edge"), pathFocus = uniform("pathFocus");
  const limit = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const columns = Math.ceil(Math.sqrt(images.length * 1.25));
  const rows = Math.ceil(images.length / columns);
  const w = Math.min(512, Math.floor(limit / columns), Math.floor(limit / rows * .8));
  const h = Math.floor(w * 1.25);
  const tile = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(w, h) : document.createElement("canvas");
  tile.width = w;
  tile.height = h;
  const ctx = tile.getContext("2d");
  if (!ctx) { dispose(); return; }
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, columns * w, rows * h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const uploaded = images.map((image, index) => {
    if (!image.naturalWidth) return false;
    // Reset the staging tile's origin-clean flag after a cross-origin failure.
    tile.width = w;
    const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
    const dw = image.naturalWidth * scale, dh = image.naturalHeight * scale;
    ctx.drawImage(image, (w - dw) / 2, (h - dh) / 2, dw, dh);
    try {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, index % columns * w, Math.floor(index / columns) * h,
        gl.RGBA, gl.UNSIGNED_BYTE, tile);
      return true;
    } catch { return false; }
  });
  gl.uniform2f(uniform("layoutSize"), columns, rows);
  gl.uniform2f(uniform("textureRes"), w, h);
  canvas.dataset.atlas = [columns * w, rows * h, uploaded.filter(Boolean).length].join("x");
  return {
    begin(width: number, height: number, x: number, y: number, observing: boolean, progress: number, path: boolean) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(viewport, width, height);
      gl.uniform2f(pointer, x, y);
      gl.uniform1f(active, Number(observing));
      gl.uniform1f(entry, progress);
      gl.uniform1f(pathFocus, Number(path));
    },
    cell(i: number, x: number, y: number, width: number, height: number, pixelSize: number, distance: number) {
      if (!uploaded[i]) return;
      gl.uniform4f(rect, x, y, width, height);
      gl.uniform2f(slot, i % columns, Math.floor(i / columns));
      gl.uniform1f(rest, pixelSize);
      gl.uniform1f(edge, distance);
      gl.uniform1f(radius, Math.max(48, width * .48));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      renderStats.calls++;
      renderStats.triangles += 2;
    },
    dispose,
  };
}

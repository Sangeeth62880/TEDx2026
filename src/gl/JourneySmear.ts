import { renderStats } from "@/lib/performance";
import streak from "./shaders/streak.frag";

// One small drawing surface serves all visible photographs. The DOM image is
// also the full-resolution resting frame and the fallback on context loss.
export function createJourneySmear() {
  const surface = document.createElement("canvas");
  const gl = surface.getContext("webgl2", { antialias: false, alpha: false });
  if (!gl) return;
  const program = gl.createProgram()!;
  const shaders = [
    [gl.VERTEX_SHADER, `#version 300 es
    out vec2 uv;
    void main() {
      uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      gl_Position = vec4(uv * 2. - 1., 0., 1.);
    }`],
    [gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    in vec2 uv;
    out vec4 color;
    uniform sampler2D photo;
    uniform vec2 crop;
    uniform float speed;
    ${streak.replace("i < 8", "i < 3")}
    void main() {
      vec2 at = (vec2(uv.x, 1.-uv.y)-.5)*crop+.5;
      float field = fbm(vec3(uv*vec2(9.,2.25),0.));
      vec3 base = texture(photo,at).rgb;
      vec3 dragged = base;
      for(int i=1;i<=5;i++) {
        vec2 delta = vec2(0.,float(i)*(.012+abs(field)*.18)*speed);
        dragged = max(dragged,texture(photo,at-delta).rgb);
      }
      color = vec4(mix(base,dragged,speed),1.);
    }`],
  ] as const;
  for (const [type, source] of shaders) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  const textures = new Map<HTMLImageElement, { texture: WebGLTexture; src: string }>();
  const speed = gl.getUniformLocation(program, "speed");
  const crop = gl.getUniformLocation(program, "crop");
  return {
    prepare(image: HTMLImageElement) {
      if (gl.isContextLost() || !image.naturalWidth) return;
      const src = image.currentSrc || image.src;
      const previous = textures.get(image);
      if (previous?.src === src) return;
      const texture = gl.createTexture();
      if (!texture) return;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); }
      catch { gl.deleteTexture(texture); return; }
      if (previous) gl.deleteTexture(previous.texture);
      textures.set(image, { texture, src });
    },
    draw(image: HTMLImageElement, output: HTMLCanvasElement, intensity: number, width: number, height: number) {
      const entry = textures.get(image);
      if (!entry || gl.isContextLost() || !width || !height) return;
      if (surface.width !== width || surface.height !== height) {
        surface.width = width;
        surface.height = height;
      }
      gl.bindTexture(gl.TEXTURE_2D, entry.texture);
      const ratio = width / height / (image.naturalWidth / image.naturalHeight);
      gl.uniform2f(crop, Math.min(1,ratio), Math.min(1,1/ratio));
      gl.uniform1f(speed,intensity);
      gl.viewport(0,0,width,height);
      gl.drawArrays(gl.TRIANGLES,0,3);
      renderStats.calls++;
      renderStats.triangles++;
      if (output.width !== width || output.height !== height) {
        output.width = width;
        output.height = height;
      }
      output.getContext("2d")?.drawImage(surface,0,0);
      output.hidden = false;
    },
    dispose() {
      textures.forEach(({ texture }) => gl.deleteTexture(texture));
      gl.deleteProgram(program);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  };
}

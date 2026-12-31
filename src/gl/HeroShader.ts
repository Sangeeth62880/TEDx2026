import portraitVertex from "./shaders/portrait.vert";
import quadVertex from "./shaders/quad.vert";
import portraitFragment from "./shaders/portrait.frag";
import warpTemplate from "./shaders/warp.frag";
import ditherTemplate from "./shaders/dither.frag";
import compositeFragment from "./shaders/composite.frag";

import streak from "./shaders/streak.frag";

import { revealSweep } from "./formation";
import speckle from "./shaders/speckle.frag";
import { takeProgram, type ProgramSource } from "./programs";

const ditherFragment = ditherTemplate.replace("/* shared speckle */\n", speckle);
const warpFragment = warpTemplate.replace("/* shared streak field */\n", streak);

// The original dither entry point still computes every output colour.
const transparentDither = ditherFragment.replace(
  "#version 300 es\n",
  "#version 300 es\n#define main referenceDither\n",
) + "\n" + compositeFragment;

/** The same sources the constructor links, for linking them ahead of time. */
export const heroPrograms: readonly ProgramSource[] = [
  [portraitVertex, portraitFragment], [quadVertex, warpFragment], [quadVertex, transparentDither],
];

type Target = {
  fb: WebGLFramebuffer;
  tex: WebGLTexture;
  w: number;
  h: number;
};

export type PlaneViewport = { x: number; y: number; width: number; height: number };
/** The hero's colour grade. See `gradeHero` in composite.frag. */
export type HeroGrade = { blackPoint: number; contrast: number; redSaturation: number; red: readonly [number, number, number] };
export type GlitchSlice = { y0: number; y1: number; shift: number; reveal: number };
export type GlitchFrame = { slices: readonly GlitchSlice[]; shiftY?: number; seed?: number; dither?: number };

export function loadHeroImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Failed to load hero texture: ${url}`));
    image.src = url;
  });
}

// Driver port from HafizHussain24/Tedx at 60d1eb95, src/shader/HeroShader.js.
// Experience owns the shared context, the plane's viewport and the RAF.
export class HeroShader {
  private readonly progImage: WebGLProgram;
  private readonly progFBM: WebGLProgram;
  private readonly progDither: WebGLProgram;
  private readonly vao: WebGLVertexArrayObject;
  private readonly vb: WebGLBuffer;
  private readonly texPortrait: WebGLTexture;
  private readonly texDepth: WebGLTexture;
  private readonly locations = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  private fboA?: Target;
  private fboB?: Target;
  private portraitCached = false;

  private depthMX = 0.5;
  private depthMY = 0.5;
  private fbmMX = 0.5;
  private fbmMY = 0.5;
  private hoverAmount = 0.0;
  resolveRadius = 0;
  private lastNow = 0;
  private fbmAccTime = 0;
  private ditherAccTime = 0;
  private readonly baseFps = 24;
  private readonly config = {
    scale: 1.25,
    offsetY: 0.0,
    fbmIntensity: 1.0,
    ditherAmount: 0.85,
    hoverShift: 0.12,
    tiltAmount: 0.20,
    fbmMouseFollow: 0.08,
    backglowIntensity: 1.15,
    backglowRadius: 1.0,
    glowCenterX: 0.50,
    glowCenterY: 0.58,
  };

  compositeUnderlay = false;
  beforeComposite?: (portrait: WebGLTexture, viewport: PlaneViewport) => void;
  glitch?: GlitchFrame;
  reveal = 1;
  fade = 1;
  dissolve = 0;
  arrivalMap?: WebGLTexture;
  /** Left out, the output is the reference's. */
  grade?: HeroGrade;

  constructor(private readonly gl: WebGL2RenderingContext, portrait: HTMLImageElement, depth: HTMLImageElement) {
    this.progImage = this.linkProgram(portraitVertex, portraitFragment);
    this.progFBM = this.linkProgram(quadVertex, warpFragment);
    this.progDither = this.linkProgram(quadVertex, transparentDither);

    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([
        -1, -1, 0, 0,
        1, -1, 1, 0,
        -1, 1, 0, 1,
        1, 1, 1, 1,
      ]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
    gl.bindVertexArray(null);

    this.texPortrait = this.createTexture(portrait);
    this.texDepth = this.createTexture(depth);
  }

  private compileShader(type: number, source: string) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    if (!shader) throw new Error("Could not create the hero shader.");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(`Hero shader compile failed: ${log}`);
    }
    return shader;
  }

  private linkProgram(vertex: string, fragment: string) {
    const gl = this.gl;
    const linked = takeProgram(gl, vertex, fragment);
    if (linked) {
      this.locations.set(linked, new Map());
      return linked;
    }
    const vs = this.compileShader(gl.VERTEX_SHADER, vertex);
    let fs: WebGLShader | undefined;
    try {
      fs = this.compileShader(gl.FRAGMENT_SHADER, fragment);
      const program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const log = gl.getProgramInfoLog(program);
        gl.deleteProgram(program);
        throw new Error(`Hero shader link failed: ${log}`);
      }
      this.locations.set(program, new Map());
      return program;
    } finally {
      gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
    }
  }

  private setTextureSampling() {
    const gl = this.gl;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }

  private createFBO(w: number, h: number): Target {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.setTextureSampling();

    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!complete) {
      gl.deleteFramebuffer(fb);
      gl.deleteTexture(tex);
      throw new Error("The RGBA8 hero framebuffer is unavailable.");
    }
    return { fb, tex, w, h };
  }

  private createTexture(source: HTMLImageElement) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    this.setTextureSampling();
    return tex;
  }

  private deleteFBO(target?: Target) {
    if (!target) return;
    this.gl.deleteFramebuffer(target.fb);
    this.gl.deleteTexture(target.tex);
  }

  resize(width: number, height: number) {
    if (this.fboA?.w === width && this.fboA.h === height) return;
    this.portraitCached = false;
    this.deleteFBO(this.fboA);
    this.deleteFBO(this.fboB);
    this.fboA = this.createFBO(width, height);
    this.fboB = this.createFBO(Math.max(1, Math.floor(width * 0.75)), Math.max(1, Math.floor(height * 0.75)));
  }

  private easeOutQuart(s: number) {
    return 1.0 - Math.pow(1.0 - s, 4.0);
  }

  private easeInOutQuart(s: number) {
    return s < 0.5 ? 8.0 * Math.pow(s, 4.0) : 1.0 - Math.pow(-2.0 * s + 2.0, 4.0) / 2.0;
  }

  private easeInOutCubic(s: number) {
    return s < 0.5 ? 4.0 * Math.pow(s, 3.0) : 1.0 - Math.pow(-2.0 * s + 2.0, 3.0) / 2.0;
  }

  private u(program: WebGLProgram, name: string) {
    const locations = this.locations.get(program)!;
    if (!locations.has(name)) locations.set(name, this.gl.getUniformLocation(program, name));
    return locations.get(name) ?? null;
  }

  private drawQuad() {
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  }

  resetClock() {
    this.portraitCached = false;
    this.lastNow = this.fbmAccTime = this.ditherAccTime = this.hoverAmount = 0;
    this.depthMX = this.depthMY = this.fbmMX = this.fbmMY = 0.5;
  }

  render(now: number, viewport: PlaneViewport, input: { x: number; y: number; hover: number }, draw = true, output: WebGLFramebuffer | null = null) {
    if (!this.fboA || !this.fboB) return;
    const gl = this.gl;
    const dt = this.lastNow ? Math.min((now - this.lastNow) / 1000, 0.1) : 1 / 60;
    this.lastNow = now;
    // A nonzero origin preserves the reference's first-frame delta branch.
    const sec = (now - 1000) / 1000;

    // Mouse momentum smoothing
    this.depthMX += (input.x - this.depthMX) * 0.08;
    this.depthMY += (input.y - this.depthMY) * 0.08;
    this.fbmMX += (input.x - this.fbmMX) * 0.03;
    this.fbmMY += (input.y - this.fbmMY) * 0.03;

    // Smooth hover state transition
    this.hoverAmount += (input.hover - this.hoverAmount) * 0.06;

    // Compute unified shift and tilt parameters
    const shiftFactor = (0.2 + this.hoverAmount * 0.8);
    const hoverShift = this.config.hoverShift * shiftFactor;
    const tilt = this.config.tiltAmount * shiftFactor;

    // Appear state transitions from the reference
    const opProgress = Math.min(Math.max(sec - 0.1, 0) / 0.5, 1.0);
    const opacity = this.easeOutQuart(opProgress);

    const exProgress = Math.min(sec / 0.8, 1.0);
    const exposure = -0.5 + 0.5 * this.easeInOutQuart(exProgress);

    const mrProgress = Math.min(sec / 1.0, 1.0);
    const mixRadius = 1.0 + (0.44 - 1.0) * this.easeInOutCubic(mrProgress);

    const spProgress = Math.min(sec / 0.9, 1.0);
    const speed = 0.35 + (0.12 - 0.35) * this.easeInOutQuart(spProgress);

    this.fbmAccTime += speed * dt * this.baseFps;
    this.ditherAccTime += 0.5 * dt * this.baseFps;
    if (!draw) return;

    // Pass 1: Portrait and depth parallax
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboA.fb);
    gl.viewport(0, 0, this.fboA.w, this.fboA.h);
    gl.clearColor(0.0, 0.0, 0.0, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(this.progImage);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texPortrait);
    gl.uniform1i(this.u(this.progImage, "uSourceImage"), 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.texDepth);
    gl.uniform1i(this.u(this.progImage, "uDepthMap"), 1);

    gl.uniform2f(this.u(this.progImage, "uResolution"), this.fboA.w, this.fboA.h);
    gl.uniform2f(this.u(this.progImage, "uMousePos"), this.depthMX, this.depthMY);
    gl.uniform1f(this.u(this.progImage, "uHoverShift"), hoverShift);
    gl.uniform1f(this.u(this.progImage, "uTiltAmount"), tilt);
    gl.uniform1f(this.u(this.progImage, "uHover"), this.hoverAmount);
    gl.uniform1f(this.u(this.progImage, "uExposure"), exposure);
    gl.uniform1f(this.u(this.progImage, "uOpacity"), opacity);
    gl.uniform1f(this.u(this.progImage, "uScale"), this.config.scale);
    gl.uniform2f(this.u(this.progImage, "uOffset"), 0.0, this.config.offsetY);
    gl.uniform1f(this.u(this.progImage, "uBackglowIntensity"), this.config.backglowIntensity);
    gl.uniform1f(this.u(this.progImage, "uBackglowRadius"), this.config.backglowRadius);
    gl.uniform2f(this.u(this.progImage, "uGlowCenter"), this.config.glowCenterX, this.config.glowCenterY);
    this.drawQuad();

    // Pass 2: Warped FBM
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboB.fb);
    gl.viewport(0, 0, this.fboB.w, this.fboB.h);
    gl.clearColor(0.0, 0.0, 0.0, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(this.progFBM);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fboA.tex);
    gl.uniform1i(this.u(this.progFBM, "uTexture"), 0);

    gl.uniform2f(this.u(this.progFBM, "uResolution"), this.fboB.w, this.fboB.h);
    gl.uniform2f(this.u(this.progFBM, "uMousePos"), this.fbmMX, this.fbmMY);
    gl.uniform1f(this.u(this.progFBM, "uTime"), this.fbmAccTime);
    gl.uniform1f(this.u(this.progFBM, "uMixRadius"), mixRadius);
    gl.uniform1f(this.u(this.progFBM, "uIntensity"), this.config.fbmIntensity);
    gl.uniform1f(this.u(this.progFBM, "uHover"), this.hoverAmount);
    gl.uniform1f(this.u(this.progFBM, "uFbmMouseFollow"), this.config.fbmMouseFollow);
    this.drawQuad();

    this.portraitCached = true;
    this.drawComposite(viewport, output);
  }

  drawRestingPortrait(viewport: PlaneViewport) {
    if (!this.portraitCached) return false;
    this.drawComposite(viewport, null);
    return true;
  }

  private drawComposite(viewport: PlaneViewport, output: WebGLFramebuffer | null) {
    if (!this.fboA || !this.fboB) return;
    const gl = this.gl;
    // Pass 3: Dither and film grain, registered in the shared canvas by default
    gl.bindFramebuffer(gl.FRAMEBUFFER, output);
    const resolved = this.resolveRadius >= 1;
    const portrait = resolved ? this.fboA.tex : this.fboB.tex;
    if (!output) this.beforeComposite?.(portrait, viewport);
    gl.useProgram(this.progDither);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, portrait);
    gl.uniform1i(this.u(this.progDither, "uTexture"), 0);
    gl.uniform1f(this.u(this.progDither, "uDissolve"), this.dissolve);
    gl.uniform1f(this.u(this.progDither, "uFade"), output ? 1 : this.fade);
    gl.uniform1f(this.u(this.progDither, "uSweep"), revealSweep);
    gl.uniform1f(this.u(this.progDither, "uEdgeBlend"), Number(this.compositeUnderlay && !output));
    const grade = this.grade;
    gl.uniform4f(this.u(this.progDither, "uGrade"), grade?.blackPoint ?? 0, grade ? 2 * (grade.contrast - 1) : 0,
      grade ? grade.redSaturation - 1 : 0, Number(Boolean(grade)));
    gl.uniform3fv(this.u(this.progDither, "uRed"), grade?.red ?? [1, 0, 0]);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.arrivalMap ?? this.fboA.tex);
    gl.uniform1i(this.u(this.progDither, "uArrivalMap"), 2);
    gl.uniform1i(this.u(this.progDither, "uRevealMode"), Number(Boolean(this.arrivalMap)));
    if (this.compositeUnderlay) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    if (this.glitch && !output) {
      this.drawGlitchSlices(viewport, resolved, this.glitch);
    } else {
      gl.viewport(viewport.x, viewport.y, viewport.width, viewport.height);
      gl.uniform1f(this.u(this.progDither, "uTime"), this.ditherAccTime);
      gl.uniform1f(this.u(this.progDither, "uDitherAmount"), resolved ? 0 : this.config.ditherAmount);
      gl.uniform1f(this.u(this.progDither, "uReveal"), this.reveal);
      this.drawQuad();
    }
    if (this.compositeUnderlay) gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0);
  }

  private drawGlitchSlices(viewport: PlaneViewport, resolved: boolean, glitch: GlitchFrame) {
    const gl = this.gl;
    if (!glitch.slices.length || this.reveal <= 0) return;
    const shiftY = Math.round(viewport.height * (glitch.shiftY ?? 0));
    const seed = glitch.seed ?? 0;
    const ditherAmount = resolved ? 0 : (glitch.dither ?? this.config.ditherAmount);
    gl.enable(gl.SCISSOR_TEST);
    try {
      for (let i = 0; i < glitch.slices.length; i++) {
        const slice = glitch.slices[i];
        if (slice.reveal <= 0) continue;
        const bot = Math.max(0, viewport.y + Math.floor(slice.y0 * viewport.height));
        const top = Math.min(gl.drawingBufferHeight, viewport.y + Math.floor(slice.y1 * viewport.height));
        if (top <= bot) continue;
        gl.scissor(0, bot, gl.drawingBufferWidth, top - bot);
        gl.viewport(viewport.x + Math.round(viewport.width * slice.shift), viewport.y + shiftY, viewport.width, viewport.height);
        gl.uniform1f(this.u(this.progDither, "uTime"), this.ditherAccTime + seed + i * 5.3);
        gl.uniform1f(this.u(this.progDither, "uDitherAmount"), ditherAmount);
        gl.uniform1f(this.u(this.progDither, "uReveal"), this.reveal * slice.reveal);
        this.drawQuad();
      }
    } finally {
      gl.disable(gl.SCISSOR_TEST);
    }
  }

  captureLook(viewport: PlaneViewport, scale: number, now: number, initialNow: number) {
    return this.readLook(this.drawLook(viewport, scale, now, initialNow));
  }

  /** The drawing half of `captureLook`. Reading the pixels back right away waits for the GPU. */
  drawLook(viewport: PlaneViewport, scale: number, now: number, initialNow: number) {
    const gl = this.gl;
    const { width, height } = viewport;
    const target = this.createFBO(width, height);
    const { reveal, dissolve, arrivalMap } = this;
    try {
      this.resize(Math.max(1, Math.floor(width * scale)), Math.max(1, Math.floor(height * scale)));
      this.resetClock();
      this.reveal = 1;
      this.dissolve = 0;
      this.arrivalMap = undefined;
      const input = { x: .5, y: .5, hover: 0 };
      for (let tick = initialNow; tick < now - .1; tick += 1000 / 60) {
        this.render(tick, viewport, input, false);
      }
      this.render(now, { x: 0, y: 0, width, height }, input, true, target.fb);
      return target;
    } catch (error) {
      this.deleteFBO(target);
      throw error;
    } finally {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.reveal = reveal;
      this.dissolve = dissolve;
      this.arrivalMap = arrivalMap;
      this.resetClock();
    }
  }

  readLook(target: Target) {
    const gl = this.gl, { fb, tex, w: width, h: height } = target;
    const pixels = new Uint8Array(width * height * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    return { texture: tex, pixels, width, height };
  }

  destroy() {
    const gl = this.gl;
    this.deleteFBO(this.fboA);
    this.deleteFBO(this.fboB);
    gl.deleteTexture(this.texPortrait);
    gl.deleteTexture(this.texDepth);
    gl.deleteBuffer(this.vb);
    gl.deleteVertexArray(this.vao);
    this.locations.forEach((_, program) => gl.deleteProgram(program));
  }
}

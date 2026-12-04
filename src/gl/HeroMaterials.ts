import quad from "./shaders/materialQuad.vert";
import ground from "./shaders/heroGround.frag";
import lettering from "./shaders/heroLettering.frag";
import shedVert from "./shaders/heroShedding.vert";
import shedFrag from "./shaders/heroShedding.frag";
import { loadCanvasFont, rasterizeHeroGlyphs, type HeroGlyphs } from "./HeroGlyphs";
import { canHoverWithMotion, claimAnomaly, hasActiveAnomaly, motionPriority } from "@/lib/motion";
import { getQuality, renderStats } from "@/lib/performance";

export function heroHead(figure: Box) {
  return [figure.left + figure.width * .51, figure.top + figure.height * .29] as const;
}

const sequence = ["slice", "shedding", "slice", "scan"] as const;
const duration = { slice: 120, shedding: 2500, scan: 600 };
type Anomaly = typeof sequence[number];
type Box = Pick<DOMRectReadOnly, "left" | "top" | "width" | "height">;
type Pointer = { x: number; y: number; active: boolean };
type Pass = { program: WebGLProgram; uniforms: Record<string, WebGLUniformLocation | null> };

export function compileMaterialPass(gl: WebGL2RenderingContext, vertex: string, fragment: string, names: string): Pass {
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(message ?? "Hero material program failed.");
  }
  return {
    program,
    uniforms: Object.fromEntries(names.split(" ").map(name => [name, gl.getUniformLocation(program, name)])),
  };
}

export class HeroMaterials {
  readonly variant: "field" | "calm" | "a" | "b" | "off";
  private readonly canvas: HTMLCanvasElement;
  private readonly ground: Pass;
  private readonly letters: Pass;
  private readonly shed: Pass;
  private readonly texture: WebGLTexture;
  private readonly edgeBuffer: WebGLBuffer;
  private readonly edgeVao: WebGLVertexArrayObject;
  private font?: string;
  private glyphs?: HeroGlyphs;
  private layoutKey = "";
  private closed = false;
  private next = Infinity;
  private lastAnomaly = -Infinity;
  private slot = 0;
  private effect?: { kind: Anomaly; start: number; end: number; letter?: number; release: () => void };

  constructor(private readonly gl: WebGL2RenderingContext, private readonly heading: HTMLElement, wake: () => void) {
    this.canvas = gl.canvas as HTMLCanvasElement;
    const variant = new URLSearchParams(location.search).get("bg");
    this.variant = variant === "a" || variant === "b" || variant === "calm" || variant === "off" ? variant : "field";
    this.ground = compileMaterialPass(gl, quad, ground, "uSize uHead uRadius uTick uOpacity");
    this.letters = compileMaterialPass(gl, quad, lettering, "uGlyphs uSize uPointer uCap uShiftGlyph uShiftInk uTick uErode uEntry uEm uScan uDistance");
    this.shed = compileMaterialPass(gl, shedVert, shedFrag, "uSize uOrigin uPointer uAge uDpr");
    this.texture = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
    for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
    this.edgeBuffer = gl.createBuffer()!;
    this.edgeVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.edgeVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.edgeBuffer);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);
    gl.bindVertexArray(null);
    void loadCanvasFont(heading).then(font => {
      if (!this.closed) { this.font = font; wake(); }
    });
  }

  measure(heading: Box) {
    if (!this.font) return;
    const key = `${heading.width}/${heading.height}/${devicePixelRatio}`;
    if (key === this.layoutKey) return;
    this.layoutKey = key;
    const glyphs = rasterizeHeroGlyphs(this.gl, this.texture, this.heading, this.font);
    if (!glyphs) return;
    this.glyphs = glyphs;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.edgeBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, glyphs.edges, gl.STATIC_DRAW);
    const edges = glyphs.edges.slice();
    for (let i = 0; i < edges.length; i += 2) {
      edges[i] -= glyphs.pad;
      edges[i + 1] -= 2;
    }
    return edges;
  }

  private submitQuad() {
    const gl = this.gl;
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    renderStats.calls++;
    renderStats.triangles += 2;
  }

  drawGround(now: number, figure: Box, surface: Box, pointer: Pointer, opacity: number, still: boolean) {
    if (opacity <= 0) return;
    const gl = this.gl;
    const { program, uniforms: u } = this.ground;
    const { width, height } = surface;
    const [x, y] = heroHead(figure);
    const headX = x - surface.left;
    const headY = y - surface.top;
    const move = pointer.active && !still ? .02 : 0;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.useProgram(program);
    gl.uniform2f(u.uSize, width, height);
    gl.uniform2f(u.uHead, headX + (pointer.x - headX) * move, headY + (pointer.y - headY) * move);
    gl.uniform1f(u.uRadius, this.variant === "off" ? 0 : height * .45 * (1 + (still ? 0 : .06 * Math.sin(now * .002 * Math.PI / 10))));
    gl.uniform1f(u.uTick, still ? 0 : Math.floor(now * .012) % 1200);
    gl.uniform1f(u.uOpacity, opacity);
    this.submitQuad();
    if (this.canvas.dataset.heroBackground !== this.variant) this.canvas.dataset.heroBackground = this.variant;
  }

  wordMask(heading: Box, surface: Box) {
    const glyphs = this.glyphs;
    if (!glyphs) return;
    const px = this.gl.drawingBufferWidth / surface.width;
    const py = this.gl.drawingBufferHeight / surface.height;
    const x = heading.left - surface.left - glyphs.pad;
    const y = heading.top - surface.top - 2;
    const rect: [number, number, number, number] = [
      Math.round(x * px), this.gl.drawingBufferHeight - Math.round((y + glyphs.height) * py),
      Math.round(glyphs.width * px), Math.round(glyphs.height * py),
    ];
    return { rect, texture: this.texture, emUv: glyphs.em / glyphs.width };
  }

  drawWord(now: number, heading: Box, surface: Box, pointer: Pointer, entry: number, erosion: number, still: boolean, canSchedule: boolean, frame?: Box) {
    const glyphs = this.glyphs;
    if (!glyphs) return;
    this.canvas.dataset.heroLettering ??= "";
    const x = heading.left - surface.left - glyphs.pad;
    const y = heading.top - surface.top - 2;
    this.schedule(now, x, glyphs, canSchedule && !still && entry === 1 && erosion === 0, pointer);
    if (entry <= 0 || erosion >= .91) return;
    const gl = this.gl;
    const px = gl.drawingBufferWidth / surface.width;
    const py = gl.drawingBufferHeight / surface.height;
    const effect = this.effect;
    const shift = effect?.letter === undefined ? undefined : glyphs.letters[effect.letter];
    const { program, uniforms: u } = this.letters;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (frame) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(Math.round((frame.left - surface.left) * px),
        gl.drawingBufferHeight - Math.round((frame.top - surface.top + frame.height) * py),
        Math.round(frame.width * px), Math.round(frame.height * py));
    }
    gl.viewport(...this.wordMask(heading, surface)!.rect);
    gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.uniform1i(u.uGlyphs, 0);
    gl.uniform2f(u.uSize, glyphs.width, glyphs.height);
    gl.uniform2f(u.uPointer, pointer.active && !still ? pointer.x - x : -1000, pointer.active && !still ? pointer.y - y : -1000);
    gl.uniform2f(u.uCap, glyphs.capTop, glyphs.capBottom);
    gl.uniform2f(u.uShiftGlyph, shift?.left ?? 0, shift?.right ?? 0);
    gl.uniform2f(u.uShiftInk, 2, glyphs.lineHeight);
    gl.uniform1f(u.uTick, still ? 0 : Math.floor(now * .012) % 1200);
    gl.uniform1f(u.uErode, erosion);
    gl.uniform1f(u.uEntry, entry);
    gl.uniform1f(u.uEm, glyphs.em);
    gl.uniform1f(u.uScan, effect?.kind === "scan" ? (now - effect.start) / duration.scan : -1);
    gl.uniform1f(u.uDistance, surface.width);
    this.submitQuad();
    if (effect?.kind === "shedding") this.drawShedding(now - effect.start, x, y, surface, pointer, glyphs);
    if (frame) gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
  }

  private drawShedding(age: number, x: number, y: number, surface: Box, pointer: Pointer, glyphs: HeroGlyphs) {
    const gl = this.gl;
    const { program, uniforms: u } = this.shed;
    const count = getQuality().name === "LOW" ? Math.min(150, glyphs.edges.length / 2) : glyphs.edges.length / 2;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.useProgram(program);
    gl.bindVertexArray(this.edgeVao);
    gl.uniform2f(u.uSize, surface.width, surface.height);
    gl.uniform2f(u.uOrigin, x, y);
    gl.uniform2f(u.uPointer, pointer.active ? pointer.x : -1000, pointer.active ? pointer.y : -1000);
    gl.uniform1f(u.uAge, age / 1000);
    gl.uniform1f(u.uDpr, gl.drawingBufferWidth / surface.width);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.bindVertexArray(null);
    renderStats.calls++;
    renderStats.particles += count;
  }

  private schedule(now: number, x: number, glyphs: HeroGlyphs, eligible: boolean, pointer: Pointer) {
    if (!eligible || !canHoverWithMotion()) { this.pause(); return; }
    const safe = (index: number) => {
      const bounds = glyphs.letters[index];
      return !pointer.active || pointer.x < x + bounds.left - innerWidth * .22 || pointer.x > x + bounds.right + innerWidth * .22;
    };
    if (this.effect && (now >= this.effect.end || (this.effect.letter !== undefined && !safe(this.effect.letter)))) this.settle();
    if (this.next === Infinity) this.next = now + 6000 + Math.random() * 3000;
    if (now < this.next || this.effect || !this.canClaim(now)) return;
    const kind = sequence[this.slot++ % sequence.length];
    let letter: number | undefined;
    if (kind === "slice") {
      const candidates = glyphs.letters.map((_, index) => index).filter(safe);
      letter = candidates[Math.floor(Math.random() * candidates.length)];
      if (letter === undefined) {
        this.next = now + 6000 + Math.random() * 3000;
        return;
      }
    }
    this.next = now + 6000 + Math.random() * 3000;
    const release = this.claimTimedAnomaly(now, this.settle);
    if (!release) return;
    this.effect = { kind, start: now, end: now + duration[kind], letter, release };
    this.canvas.dataset.heroAnomaly = kind;
  }

  private canClaim(now: number) {
    return now - this.lastAnomaly >= 6000 && !hasActiveAnomaly();
  }

  claimTimedAnomaly = (now: number, settle: () => void) => {
    if (!this.canClaim(now)) return;
    const release = claimAnomaly(motionPriority.reveal, settle);
    if (release) this.lastAnomaly = now;
    return release;
  };

  get glyphTexture() { return this.glyphs ? this.texture : undefined; }

  get anomalyActive() { return Boolean(this.effect); }

  private settle = () => {
    this.effect?.release();
    this.effect = undefined;
    delete this.canvas.dataset.heroAnomaly;
  };

  pause() {
    this.settle();
    this.next = Infinity;
  }

  destroy() {
    this.closed = true;
    this.pause();
    delete this.canvas.dataset.heroLettering;
    delete this.canvas.dataset.heroBackground;
    const gl = this.gl;
    for (const pass of [this.ground, this.letters, this.shed]) gl.deleteProgram(pass.program);
    gl.deleteTexture(this.texture);
    gl.deleteBuffer(this.edgeBuffer);
    gl.deleteVertexArray(this.edgeVao);
  }
}

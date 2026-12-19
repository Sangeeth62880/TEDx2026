import { clampUnit } from "@/lib/baseline";
import { getQuality, renderStats } from "@/lib/performance";
import { ANOMALY_X, anomalyX, gridTier } from "@/lib/anomalyX";
import type { PlaneViewport } from "./HeroShader";
import { compileMaterialPass } from "./HeroMaterials";
import { returnProgram, type ProgramSource } from "./programs";
import vertex from "./shaders/attentionField.vert";
import fragment from "./shaders/attentionField.frag";

export const attentionFieldDefaults = {
  clearRadius: .22,
  observerRadius: .26,
  opacity: .13,
  lengthMin: 6,
  lengthMax: 22,
  ramp: [237 / 255, 236 / 255, 231 / 255, 224 / 255, 45 / 255, 45 / 255],
};

export const fieldPrograms: readonly ProgramSource[] = [[vertex, fragment]];

// The full High grid exceeded the measured frame budget in Chromium.
const grids = { HIGH: [80, 45], MID: [64, 36], LOW: [40, 22] } as const;
const bootDuration = 1200;
const pulseDuration = 1400;
const pulseDelay = () => 8500 + Math.random() * 4000;
type Box = Pick<DOMRectReadOnly, "left" | "top" | "width" | "height">;
type Grid = { vao: WebGLVertexArrayObject; buffer: WebGLBuffer; cols: number; rows: number };
type Pointer = { x: number; y: number; active: boolean };
const absent: Pointer = { x: 0, y: 0, active: false };
type WordMask = { rect: [number, number, number, number]; texture: WebGLTexture; emUv: number };
type Scene = {
  now: number; bootAt: number; progress: number; entry: number; still: boolean; intro: boolean;
  surface: Box; frame: Box; plane: Box; lattice: Box; mobile: boolean;
  head: readonly [number, number]; pointer?: Pointer; overFigure?: boolean; light?: number;
  opacity?: number; clearRadius?: number;
  portrait: WebGLTexture; viewport: PlaneViewport; word?: WordMask;
};

export class AttentionField {
  private readonly pass;
  private readonly grids = new Map<string, Grid>();
  private readonly canvas: HTMLCanvasElement;
  private readonly debug?: HTMLPreElement;
  private nextPulse = Infinity;
  private pulse?: { start: number; release: () => void };

  constructor(private readonly gl: WebGL2RenderingContext,
    private readonly claim?: (now: number, settle: () => void) => (() => void) | undefined) {
    this.canvas = gl.canvas as HTMLCanvasElement;
    this.pass = compileMaterialPass(gl, vertex, fragment, "uRes uFrame uLattice uHead uObs uClear uRamp[0] uFollow uPitch uAspect uObsRadius uLight uStepTime uPulse uBoot uOrder uOpacity uLenMin uLenMax uTransfer uPortraitRect uWordRect uWordShift uPortrait uWord");
    if (new URLSearchParams(location.search).has("fieldDebug")) {
      this.debug = document.createElement("pre");
      this.debug.dataset.fieldDebug = "";
      document.body.append(this.debug);
    }
  }

  private getGrid(tier: keyof typeof grids) {
    // Register representative marks to the About grid's actual cells (its dimensions follow the breakpoint).
    const lattice = anomalyX.layout ?? ANOMALY_X.grid[gridTier(innerWidth)];
    const key = `${tier}/${lattice.cols}x${lattice.rows}`;
    const ready = this.grids.get(key);
    if (ready) return ready;
    const [cols, rows] = grids[tier];
    const data = new Float32Array(cols * rows * 5);
    const phaseX = cols % (lattice.cols * 2) === 0 ? 0 : .5;
    const phaseY = rows % (lattice.rows * 2) === 0 ? 0 : .5;
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const index = row * cols + col;
      data.set([(col + phaseX) / cols, (row + phaseY) / rows, (index + .5) * .61803399, -1, -1], index * 5);
    }
    for (let row = 0; row < lattice.rows; row++) for (let col = 0; col < lattice.cols; col++) {
      const x = (col + .5) / lattice.cols;
      const y = (row + .5) / lattice.rows;
      const index = Math.round(y * rows - phaseY) * cols + Math.round(x * cols - phaseX);
      data.set([x, y], index * 5 + 3);
    }
    const gl = this.gl;
    const vao = gl.createVertexArray()!;
    const buffer = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (const [index, width, offset] of [[0, 2, 0], [1, 1, 8], [2, 2, 12]]) {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, width, gl.FLOAT, false, 20, offset);
      gl.vertexAttribDivisor(index, 1);
    }
    gl.bindVertexArray(null);
    const grid = { vao, buffer, cols, rows };
    this.grids.set(key, grid);
    return grid;
  }

  private updatePulse(scene: Scene, enabled: boolean) {
    const { now } = scene;
    if (!enabled || !this.claim) {
      if (this.pulse) this.settlePulse();
      this.nextPulse = Infinity;
      return;
    }
    if (this.pulse && now - this.pulse.start >= pulseDuration) this.settlePulse();
    if (this.nextPulse === Infinity) this.nextPulse = now + pulseDelay();
    if (this.pulse || now < this.nextPulse || scene.overFigure) return;
    const release = this.claim(now, this.settlePulse);
    if (!release) return;
    this.nextPulse = now + pulseDelay();
    this.pulse = { start: now, release };
  }

  get pulseActive() { return Boolean(this.pulse); }

  private settlePulse = () => {
    this.pulse?.release();
    this.pulse = undefined;
  };

  pause() {
    this.settlePulse();
    this.nextPulse = Infinity;
    delete this.canvas.dataset.attentionField;
    if (this.debug) this.debug.hidden = true;
  }

  draw(scene: Scene) {
    const { now, bootAt, progress, frame, surface, lattice, pointer = absent, viewport, word, still, mobile } = scene;
    if (now < bootAt || scene.entry <= 0 || progress >= .94 || frame.top + frame.height <= 0) { this.pause(); return; }
    const quality = getQuality().name;
    const tier = mobile && quality === "HIGH" ? "MID" : quality;
    this.updatePulse(scene, !still && !scene.intro && progress === 0 && tier !== "LOW");
    const pulseStep = this.pulse ? Math.floor(clampUnit((now - this.pulse.start) / pulseDuration) * 12) / 12 : -1;
    const pulse = pulseStep >= 0 ? .18 + pulseStep * .98 : -1;
    const defaults = attentionFieldDefaults;
    const boot = still ? 1 : Math.floor(clampUnit((now - bootAt) / bootDuration) * 12) / 12;
    const order = clampUnit(progress / .6);
    const tick = still ? -1 : Math.floor(now * .008) / 8;
    const head = [(scene.head[0] - frame.left) / frame.width, (scene.head[1] - frame.top) / frame.height] as const;
    const obs = [(pointer.x - frame.left) / frame.width, (pointer.y - frame.top) / frame.height] as const;
    const opacity = (scene.opacity ?? defaults.opacity) * scene.entry;
    const { gl } = this;
    const { program, uniforms: u } = this.pass;
    const grid = this.getGrid(tier);

    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.useProgram(program);
    gl.uniform2f(u.uRes, surface.width, surface.height);
    gl.uniform4f(u.uFrame, frame.left - surface.left, frame.top - surface.top, frame.width, frame.height);
    gl.uniform4f(u.uLattice, lattice.left - surface.left, lattice.top - surface.top, lattice.width, lattice.height);
    gl.uniform1f(u.uAspect, frame.width / frame.height);
    gl.uniform2f(u.uHead, ...head);
    gl.uniform3f(u.uClear, ...head, scene.clearRadius ?? defaults.clearRadius);
    gl.uniform2f(u.uObs, ...obs);
    gl.uniform2f(u.uFollow, 0, Number(pointer.active && !still));
    gl.uniform1f(u.uObsRadius, defaults.observerRadius);
    gl.uniform1f(u.uLight, scene.light ?? 1);
    gl.uniform2f(u.uPitch, frame.width / grid.cols, frame.height / grid.rows);
    gl.uniform1f(u.uStepTime, tick);
    gl.uniform1f(u.uPulse, pulse);
    gl.uniform1f(u.uBoot, boot);
    gl.uniform1f(u.uOrder, order);
    gl.uniform1f(u.uOpacity, opacity);
    gl.uniform1f(u.uLenMin, defaults.lengthMin);
    gl.uniform1f(u.uLenMax, defaults.lengthMax);
    gl.uniform3fv(u["uRamp[0]"], defaults.ramp);
    gl.uniform1f(u.uTransfer, progress);
    gl.uniform4f(u.uPortraitRect, viewport.x, viewport.y, viewport.width, viewport.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, scene.portrait);
    gl.uniform1i(u.uPortrait, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, word?.texture ?? scene.portrait);
    gl.uniform1i(u.uWord, 1);
    gl.uniform4fv(u.uWordRect, word?.rect ?? [-2, -2, 1, 1]);
    const emUv = word?.emUv ?? 0;
    gl.uniform3f(u.uWordShift, emUv * .05, emUv * -.04, Number(progress > 0 || scene.entry < 1));
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(grid.vao);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const instances = grid.cols * grid.rows;
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, instances);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    renderStats.calls++;
    renderStats.triangles += instances * 2;
    if (this.canvas.dataset.attentionField !== tier) this.canvas.dataset.attentionField = tier;
    if (this.debug) {
      this.debug.hidden = false;
      const values = {
        uRes: [surface.width, surface.height], uAspect: frame.width / frame.height,
        uHead: head, uClear: [...head, defaults.clearRadius], uObs: obs, uObsRadius: defaults.observerRadius,
        uStepTime: tick,
        uBoot: boot, uOrder: order, uOpacity: opacity, uLenMin: defaults.lengthMin,
        uLenMax: defaults.lengthMax, uRamp: ["#EDECE7", "#E02D2D"],
      };
      this.debug.textContent = Object.entries(values).map(([name, value]) =>
        `${name} ${typeof value === "number" ? +value.toFixed(3) : value.map(item => typeof item === "number" ? +item.toFixed(3) : item).join(" ")}`).join("\n");
    }
  }

  destroy() {
    this.pause();
    this.debug?.remove();
    for (const { vao, buffer } of this.grids.values()) {
      this.gl.deleteVertexArray(vao);
      this.gl.deleteBuffer(buffer);
    }
    returnProgram(this.gl, ...this.pass.source, this.pass.program);
  }
}

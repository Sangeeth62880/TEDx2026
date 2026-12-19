import gsap from "gsap";
import { ANOMALY_X, xMask } from "@/lib/anomalyX";
import { clampUnit } from "@/lib/baseline";
import { baselineRotation, blitGlyph, cursorDecay, cursorPull, glyphSet } from "@/lib/grid/glyphs";
import { DIGIT_COLS, DIGIT_ROWS, digitFont, digitLayout, type DigitLayout } from "@/lib/grid/digits";
import { gridLanding } from "@/lib/grid/landing";
import { hasFinePointer } from "@/lib/motion";
import { observer } from "@/lib/observer";
import { countdownSection as config } from "@/data/countdown";
import type { Phase, Reading } from "./clock";

const { baseline, anomaly, cursor } = ANOMALY_X;
const { flip, intro, outro } = config;
const smooth = (t: number) => { const x = clampUnit(t); return x * x * (3 - 2 * x); };
const out = gsap.parseEase("power2.out");
export const STACKED_MEDIA = "(max-width: 47.99rem)";

/**
 * The countdown's grid of "+" marks, with the digits (or the red X) drawn by turning cells to "×". A tick decides each
 * cell's state, while the scroll windows only scale what those states show, so the two never compete. Runs on the
 * shared gsap.ticker, and only while the section is near the viewport.
 */
export class CountdownField {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly stacked = matchMedia(STACKED_MEDIA);
  private layout!: DigitLayout;
  private dayDigits = 0;
  private xCells = new Uint8Array(0);
  /** Flat per-cell state: target, flip amount now, flip amount when it started, start time, cursor turn, wave delay. */
  private on = new Uint8Array(0);
  private mix = new Float32Array(0);
  private from = new Float32Array(0);
  private startAt = new Float64Array(0);
  private hover = new Float32Array(0);
  private order = new Uint8Array(0);
  private lastOrder = 1;
  private shown: number[] = [];
  private readonly next: number[] = [];
  private phase: Phase | undefined;
  private sprites?: ReturnType<typeof glyphSet>;
  private spriteKey = "";
  private width = 0;
  private cell = 1;
  private dpr = 1;
  private box = { left: 0, top: 0 };
  private pointer = { x: -1e4, y: -1e4 };
  private lastTime = 0;
  private running = false;
  private readonly fine: boolean;
  /** Set by the section from its scroll windows. */
  wave = 1;
  leave = 0;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly reduced: boolean, private readonly beforeDraw: () => void) {
    this.ctx = canvas.getContext("2d")!;
    this.fine = config.flags.CURSOR && !reduced && hasFinePointer();
    this.arrange(2);
  }

  private arrange(dayDigits: number) {
    const layout = this.layout = digitLayout(dayDigits, this.stacked.matches);
    this.dayDigits = dayDigits;
    const { cols, rows, marginX, marginY, mask } = layout, total = cols * rows;
    this.xCells = xMask(cols, rows, mask);
    this.on = new Uint8Array(total);
    this.mix = new Float32Array(total);
    this.from = new Float32Array(total);
    this.startAt = new Float64Array(total);
    this.hover = new Float32Array(total);
    this.order = new Uint8Array(total);
    this.lastOrder = 1;
    for (let i = 0; i < total; i++) {
      const col = i % cols, row = (i - col) / cols;
      this.order[i] = Math.max(0, col - marginX) + Math.max(0, row - marginY);
      if (col < cols - marginX && row < rows - marginY) this.lastOrder = Math.max(this.lastOrder, this.order[i]);
    }
    this.shown = layout.digits.map(() => -1);
    this.phase = undefined;
    this.canvas.dataset.grid = `${cols}x${rows}`;
  }

  /** Call from a ResizeObserver with the canvas's CSS width. */
  resize(width: number, reading: Reading) {
    if (width < 1) return;
    this.width = width;
    if (digitLayout(this.dayDigits, this.stacked.matches).cols !== this.layout.cols) this.arrange(this.dayDigits);
    this.show(reading, false);
    this.measure();
    this.draw();
  }

  /** Backing store, sprites and document position. Never called per frame. */
  measure() {
    if (!this.width) return;
    const { cols, rows } = this.layout;
    const dpr = this.dpr = Math.min(config.maxDpr, devicePixelRatio || 1);
    this.cell = this.width / cols;
    const width = Math.round(this.width * dpr), height = Math.round(this.cell * rows * dpr);
    if (this.canvas.width !== width || this.canvas.height !== height) { this.canvas.width = width; this.canvas.height = height; }
    const key = `${this.cell}/${dpr}`;
    if (key !== this.spriteKey) {
      const styles = getComputedStyle(this.canvas);
      this.sprites = glyphSet(styles.getPropertyValue("--ink").trim(), styles.getPropertyValue("--red").trim(), dpr, this.cell);
      this.spriteKey = key;
    }
    const box = this.canvas.getBoundingClientRect();
    this.box.left = box.left;
    this.box.top = box.top + scrollY;
    gridLanding.field = { left: this.box.left, top: this.box.top, cell: this.cell, cols, rows };
  }

  /** Moves the cells to a reading. Only cells whose state differs start a flip. */
  show(reading: Reading, animate: boolean) {
    const dayDigits = Math.max(2, String(reading.days).length);
    if (dayDigits !== this.dayDigits) { this.arrange(dayDigits); this.measure(); animate = false; }
    animate &&= this.running;
    const now = performance.now(), { next } = this;
    next.length = 0;
    for (let i = dayDigits - 1; i >= 0; i--) next.push(Math.floor(reading.days / 10 ** i) % 10);
    next.push(Math.floor(reading.hours / 10), reading.hours % 10, Math.floor(reading.minutes / 10), reading.minutes % 10,
      Math.floor(reading.seconds / 10), reading.seconds % 10);
    const crossing = reading.phase !== this.phase;
    if (crossing && (reading.phase !== "before" || this.phase)) {
      // The digits and the red X swap in one diagonal wave.
      const step = (config.stateWaveMs - flip.ms) / this.lastOrder;
      const x = reading.phase !== "before";
      for (let i = 0; i < this.on.length; i++) this.turn(i, x ? this.xCells[i] : 0, now + Math.min(this.order[i], this.lastOrder) * step, animate);
      this.shown.fill(-1);
    }
    this.phase = reading.phase;
    if (reading.phase !== "before") return;
    for (let d = 0; d < next.length; d++) {
      if (next[d] === this.shown[d]) continue;
      this.shown[d] = next[d];
      const { col, row } = this.layout.digits[d], glyph = next[d] * DIGIT_COLS * DIGIT_ROWS;
      for (let r = 0; r < DIGIT_ROWS; r++) for (let c = 0; c < DIGIT_COLS; c++)
        this.turn((row + r) * this.layout.cols + col + c, digitFont[glyph + r * DIGIT_COLS + c], now + r * flip.rowStaggerMs, animate);
    }
  }

  private turn(i: number, on: number, at: number, animate: boolean) {
    if (!animate) { this.on[i] = this.mix[i] = on; return; }
    if (this.on[i] === on) return;
    this.on[i] = on;
    this.from[i] = this.mix[i];
    this.startAt[i] = at;
  }

  /** Ends every flip at once, for a tab that comes back or a section that left the screen. */
  settle() { this.mix.set(this.on); }

  run(running: boolean) {
    if (running === this.running || this.reduced) return;
    this.running = running;
    if (running) {
      this.lastTime = performance.now();
      gsap.ticker.add(this.draw);
    } else {
      gsap.ticker.remove(this.draw);
      this.settle();
      this.draw();
    }
  }

  draw = () => {
    this.beforeDraw();
    const { ctx, sprites, dpr, cell, canvas } = this;
    if (!sprites) return;
    const now = performance.now(), y = scrollY, motion = !this.reduced;
    const dt = Math.min(64, Math.max(0, now - this.lastTime));
    this.lastTime = now;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const { joinY } = gridLanding;
    // Until the lattices coincide the Speakers outro draws these marks.
    if (joinY !== undefined && y < joinY) return;
    const sway = joinY === undefined ? 1 : clampUnit((y - joinY) / (intro.settle * innerHeight));

    const raw = observer.getPointer();
    const observing = this.fine && raw.active && raw.type !== "touch" && !this.stacked.matches;
    if (observing) {
      this.pointer.x += (raw.x - this.box.left - this.pointer.x) * cursor.lerp;
      this.pointer.y += (raw.y - this.box.top + y - this.pointer.y) * cursor.lerp;
    }
    const decay = cursorDecay(dt), t = now * baseline.noiseStep, half = sprites.size / 2;
    const { cols, rows } = this.layout, total = cols * rows;
    const { staggerMs } = intro.wave, waveTime = this.wave * (this.lastOrder * staggerMs + flip.ms);
    const digitAlpha = 1 - smooth((this.leave - outro.digitsFrom) / (1 - outro.digitsFrom));
    for (let i = 0; i < total; i++) {
      const col = i % cols, row = (i - col) / cols;
      const x = (col + .5) * cell, cy = (row + .5) * cell;
      const on = this.on[i];
      if (this.mix[i] !== on) {
        const passed = clampUnit((now - this.startAt[i]) / flip.ms);
        this.mix[i] = passed >= 1 ? on : this.from[i] + (on - this.from[i]) * out(passed);
      }
      // Digit cells ignore the cursor, so the time always reads.
      const pull = observing && !on ? cursorPull(Math.hypot(x - this.pointer.x, cy - this.pointer.y)) * sway : 0;
      const hover = this.hover[i] = Math.max(pull, this.hover[i] * decay);
      const k = this.mix[i] * (this.wave >= 1 ? 1 : out(clampUnit((waveTime - this.order[i] * staggerMs) / flip.ms)));
      const turn = Math.max(k, hover);
      const rise = this.leave ? 1 - smooth((this.leave / outro.baselineBy - .6 * (rows - 1 - row) / (rows - 1)) / .4) : 1;
      const rest = (baseline.opacity + (.8 - baseline.opacity) * hover) * rise;
      const alpha = rest + (digitAlpha - rest) * k;
      if (alpha <= .002) continue;
      if (k >= 1) { blitGlyph(ctx, sprites.cross, x, cy, 0, anomaly.scale, alpha, half, dpr); continue; }
      const rotation = baselineRotation(col, row, t, turn, motion, sway * (1 - k));
      const scale = 1 + (anomaly.scale - 1) * k;
      if (turn < .99) blitGlyph(ctx, sprites.plus, x, cy, rotation, scale, alpha * (1 - turn), half, dpr);
      if (turn > .01) blitGlyph(ctx, sprites.plusRed, x, cy, rotation, scale, alpha * turn, half, dpr);
    }
    ctx.globalAlpha = 1;
  };

  destroy() {
    gsap.ticker.remove(this.draw);
    this.running = false;
    gridLanding.field = undefined;
  }
}

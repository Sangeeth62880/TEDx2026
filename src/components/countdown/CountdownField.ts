import gsap from "gsap";
import { ANOMALY_X, xMask } from "@/lib/anomalyX";
import { clampUnit } from "@/lib/baseline";
import { baselineRotation, blitGlyph, glyphSet, glyphSprite } from "@/lib/grid/glyphs";
import { DIGIT_COLS, DIGIT_ROWS, digitFont, digitLayout, type DigitLayout } from "@/lib/grid/digits";
import { countdownSection as config } from "@/data/countdown";
import type { Phase, Reading } from "./clock";

const { baseline } = ANOMALY_X;
const { flip, intro, outro, digit } = config;
const smooth = (t: number) => { const x = clampUnit(t); return x * x * (3 - 2 * x); };
const out = gsap.parseEase("power2.out"), drop = gsap.parseEase("power2.inOut");
export const STACKED_MEDIA = "(max-width: 47.99rem)";

const within = (value: number, window: { from: number; to: number }) => clampUnit((value - window.from) / (window.to - window.from));

/**
 * How far a part has left, 0 to 1. `edge` is its lower edge inside the section and `top` the section's place in the
 * viewport. Parts that already rest inside the band wait until the section has passed its full-screen position.
 */
export function leaving(edge: number, top: number, band: number) {
  return top < 0 && edge > 0 ? clampUnit(1 - (edge + top) / Math.min(band, edge)) : 0;
}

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
  /** Flat per-cell state: target, flip amount now, flip amount when it started, start time, wave delay. */
  private on = new Uint8Array(0);
  private mix = new Float32Array(0);
  private from = new Float32Array(0);
  private startAt = new Float64Array(0);
  private order = new Uint8Array(0);
  /** 1 for the cells around the digits, where the field steps back. */
  private quiet = new Uint8Array(0);
  private lastOrder = 1;
  private shown: number[] = [];
  private readonly next: number[] = [];
  private phase: Phase | undefined;
  private sprites?: ReturnType<typeof glyphSet>;
  private bold?: HTMLCanvasElement;
  private spriteKey = "";
  private width = 0;
  private floor = 0;
  /** The grid's top inside the section. */
  private offset = 0;
  private cell = 1;
  private dpr = 1;
  private running = false;
  /** Set by the section from its scroll windows. */
  wave = 1;
  /** The section's top edge in the viewport, and the outro band's lower edge, in px. */
  top = 0;
  band = 0;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly reduced: boolean, private readonly beforeDraw: () => void) {
    this.ctx = canvas.getContext("2d")!;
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
    this.order = new Uint8Array(total);
    this.quiet = new Uint8Array(total);
    this.lastOrder = 1;
    for (let i = 0; i < total; i++) {
      const col = i % cols, row = (i - col) / cols;
      this.order[i] = Math.max(0, col - marginX) + Math.max(0, row - marginY);
      this.quiet[i] = Number(col >= marginX - 1 && col <= cols - marginX && row >= marginY - 1 && row <= rows - marginY);
      if (col < cols - marginX && row < rows - marginY) this.lastOrder = Math.max(this.lastOrder, this.order[i]);
    }
    this.shown = layout.digits.map(() => -1);
    this.phase = undefined;
    this.canvas.dataset.grid = `${cols}x${rows}`;
  }

  /** Call from a ResizeObserver with the field's CSS width. */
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
    const { cols, rows } = this.layout, frame = this.canvas.parentElement!, view = frame.parentElement!;
    const dpr = this.dpr = Math.min(config.maxDpr, devicePixelRatio || 1);
    this.cell = this.width / cols;
    const width = Math.round(this.width * dpr), box = frame.getBoundingClientRect();
    // The canvas reaches down to the section's end, so the rows can drop onto its bottom edge.
    const around = view.getBoundingClientRect();
    this.offset = box.top - around.top;
    this.floor = Math.max(this.cell * rows, around.bottom - box.top);
    const height = Math.round(this.floor * dpr);
    this.canvas.style.height = `${this.floor}px`;
    if (this.canvas.width !== width || this.canvas.height !== height) { this.canvas.width = width; this.canvas.height = height; }
    const key = `${this.cell}/${dpr}`;
    if (key !== this.spriteKey) {
      const styles = getComputedStyle(this.canvas);
      const red = styles.getPropertyValue("--red").trim();
      this.sprites = glyphSet(styles.getPropertyValue("--ink").trim(), red, dpr, this.cell);
      this.bold = glyphSprite(red, dpr, true, this.cell * digit.size, this.cell * digit.stroke);
      this.spriteKey = key;
    }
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
      gsap.ticker.add(this.draw);
    } else {
      gsap.ticker.remove(this.draw);
      this.settle();
      this.draw();
    }
  }

  draw = () => {
    this.beforeDraw();
    const { ctx, sprites, bold, dpr, cell, canvas, floor } = this;
    if (!sprites || !bold) return;
    const now = performance.now(), motion = !this.reduced;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const t = now * baseline.noiseStep, half = sprites.size / 2, boldHalf = (cell * digit.size + 4) / 2, boldFrom = (sprites.size - 4) / (cell * digit.size);
    const { cols, rows } = this.layout, total = cols * rows;
    const { staggerMs } = intro.wave, waveMs = this.lastOrder * staggerMs + flip.ms;
    const line = Math.min(floor, this.band - this.top - this.offset);
    let wave = 1, waveTime = 0, dropped = 0, cy = 0;
    for (let i = 0; i < total; i++) {
      const col = i % cols, row = (i - col) / cols;
      if (!col) {
        const left = leaving(this.offset + (row + 1) * cell, this.top, this.band), home = (row + .5) * cell;
        wave = Math.min(this.wave, 1 - within(left, outro.unwind));
        waveTime = wave * waveMs;
        dropped = within(left, outro.fall);
        cy = home + (line - home) * drop(dropped);
      }
      if (dropped >= 1) continue;
      const x = (col + .5) * cell;
      const on = this.on[i];
      if (this.mix[i] !== on) {
        const passed = clampUnit((now - this.startAt[i]) / flip.ms);
        this.mix[i] = passed >= 1 ? on : this.from[i] + (on - this.from[i]) * out(passed);
      }
      const shown = wave >= 1 ? 1 : out(clampUnit((waveTime - this.order[i] * staggerMs) / flip.ms));
      const k = this.mix[i] * shown, quiet = this.quiet[i] * shown;
      const fade = 1 - smooth((dropped - 1 + outro.fade) / outro.fade);
      const field = baseline.opacity + (digit.fieldOpacity - baseline.opacity) * quiet;
      const alpha = field * (1 - k) * fade;
      const rotation = baselineRotation(col, row, t, k, motion, 1 - k);
      if (alpha > .002) blitGlyph(ctx, sprites.plus, x, cy, rotation, 1, alpha, half, dpr);
      // The heavy mark grows out of the "+" as it turns.
      if (k > .002) blitGlyph(ctx, bold, x, cy, (k - 1) * Math.PI / 4, boldFrom + (1 - boldFrom) * k, k * fade, boldHalf, dpr);
    }
    ctx.globalAlpha = 1;
  };

  destroy() {
    gsap.ticker.remove(this.draw);
    this.running = false;
  }
}

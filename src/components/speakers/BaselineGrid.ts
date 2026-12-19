import { clampUnit } from "@/lib/baseline";
import { ANOMALY_X } from "@/lib/anomalyX";
import { speakersSection as config } from "@/data/speakers";

const { outro, portrait } = config;
const smooth = (t: number) => { const x = clampUnit(t); return x * x * (3 - 2 * x); };
const diagonal = Math.SQRT1_2;

type Stage = { x: number; y: number; width: number; height: number; cellWidth: number; cellHeight: number };

/**
 * The outro's full-screen baseline. It grows out of the portrait's own cells, fills the screen, then clears over the
 * next section, which keeps its real DOM underneath.
 */
export class BaselineGrid {
  private readonly ctx: CanvasRenderingContext2D | null;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private count = 0;
  private x = new Float32Array(0);
  private y = new Float32Array(0);
  private distance = new Float32Array(0);
  private stepX = 1;
  private stepY = 1;
  private farthest = 1;
  private readonly ground: string;
  private readonly ink: string;
  private readonly red: string;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d");
    const styles = getComputedStyle(canvas);
    this.ground = styles.getPropertyValue("--bg").trim();
    this.ink = styles.getPropertyValue("--ink").trim();
    this.red = styles.getPropertyValue("--red").trim();
  }

  /** `stage` is in viewport px, as it sits while the section is held. */
  layout(width: number, height: number, stage: Stage) {
    if (!this.ctx) return;
    this.width = width;
    this.height = height;
    this.dpr = Math.min(portrait.maxDpr, devicePixelRatio || 1);
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    // Every second portrait cell continues the lattice, which brings it to About's density.
    const stepX = Math.max(4, stage.cellWidth * outro.cellRatio), stepY = Math.max(4, stage.cellHeight * outro.cellRatio);
    this.stepX = stepX;
    this.stepY = stepY;
    const firstX = (stage.x + stage.cellWidth / 2) % stepX, firstY = (stage.y + stage.cellHeight / 2) % stepY;
    const cols = Math.ceil((width - firstX) / stepX), rows = Math.ceil((height - firstY) / stepY);
    this.count = cols * rows;
    this.x = new Float32Array(this.count);
    this.y = new Float32Array(this.count);
    this.distance = new Float32Array(this.count);
    this.farthest = 1;
    for (let i = 0; i < this.count; i++) {
      const x = this.x[i] = firstX + (i % cols) * stepX, y = this.y[i] = firstY + Math.floor(i / cols) * stepY;
      const dx = Math.max(stage.x - x, 0, x - stage.x - stage.width), dy = Math.max(stage.y - y, 0, y - stage.y - stage.height);
      this.distance[i] = Math.hypot(dx, dy);
      this.farthest = Math.max(this.farthest, this.distance[i]);
    }
  }

  hide() { this.canvas.hidden = true; }

  private begin() {
    const ctx = this.ctx!;
    this.canvas.hidden = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    return ctx;
  }

  private plus(x: number, y: number) {
    const ctx = this.ctx!, size = outro.glyphPx, { stroke } = ANOMALY_X.glyph;
    ctx.fillRect(x - size / 2, y - stroke / 2, size, stroke);
    ctx.fillRect(x - stroke / 2, y - size / 2, stroke, size);
  }

  private cross(x: number, y: number, scale: number) {
    const ctx = this.ctx!, arm = outro.glyphPx / 2 * scale * diagonal;
    ctx.beginPath();
    ctx.moveTo(x - arm, y - arm); ctx.lineTo(x + arm, y + arm);
    ctx.moveTo(x + arm, y - arm); ctx.lineTo(x - arm, y + arm);
    ctx.stroke();
  }

  /** Beat 2: marks radiate from the portrait until they fill the screen. `inner` fades in the marks inside the frame. */
  spread(amount: number, inner: number) {
    if (!this.ctx) return;
    const ctx = this.begin(), reach = amount * (this.farthest + outro.ringPx);
    ctx.fillStyle = this.ink;
    for (let i = 0; i < this.count; i++) {
      const d = this.distance[i];
      const alpha = ANOMALY_X.baseline.opacity * (d === 0 ? inner : smooth((reach - d) / outro.ringPx));
      if (alpha <= .004) continue;
      ctx.globalAlpha = alpha;
      this.plus(this.x[i], this.y[i]);
    }
  }

  /** Beat 3: one diagonal wave turns each mark into a red "×" and clears the ground behind it. */
  clear(amount: number) {
    if (!this.ctx) return;
    const ctx = this.begin(), span = this.width + this.height;
    ctx.lineWidth = ANOMALY_X.glyph.stroke;
    ctx.strokeStyle = this.red;
    for (let i = 0; i < this.count; i++) {
      const x = this.x[i], y = this.y[i], order = clampUnit((x + y) / span);
      const passed = clampUnit((amount - order * (1 - outro.soft)) / outro.soft);
      if (passed >= 1) continue;
      // The mark turns first, then its cell opens.
      const cover = 1 - smooth((passed - .4) / .6), left = x - this.stepX / 2, top = y - this.stepY / 2;
      ctx.globalAlpha = cover;
      ctx.fillStyle = this.ground;
      ctx.fillRect(left, top, this.stepX + .5, this.stepY + .5);
      if (passed > .15) this.cross(x, y, ANOMALY_X.anomaly.scale);
      else {
        ctx.globalAlpha = ANOMALY_X.baseline.opacity;
        ctx.fillStyle = this.ink;
        this.plus(x, y);
      }
    }
  }

  /** Phones: the grid covers the next section from `top` down and fades in one diagonal wave. */
  wipe(amount: number, top: number) {
    if (!this.ctx) return;
    const ctx = this.begin(), size = outro.glyphPx * 2.5, span = this.width + this.height;
    for (let y = Math.max(0, top); y < this.height; y += size) for (let x = 0; x < this.width; x += size) {
      const alpha = 1 - smooth(amount * 1.5 - (x + y - Math.max(0, top)) / span);
      if (alpha <= .004) continue;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = this.ground;
      ctx.fillRect(x, y, size + .5, size + .5);
      ctx.globalAlpha = alpha * ANOMALY_X.baseline.opacity;
      ctx.fillStyle = this.ink;
      this.plus(x + size / 2, y + size / 2);
    }
  }
}

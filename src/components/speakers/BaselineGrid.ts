import { clampUnit } from "@/lib/baseline";
import { ANOMALY_X } from "@/lib/anomalyX";
import { blitGlyph, glyphSprite } from "@/lib/grid/glyphs";
import type { gridLanding } from "@/lib/grid/landing";
import { speakersSection as config } from "@/data/speakers";

const { outro, portrait } = config;
const smooth = (t: number) => { const x = clampUnit(t); return x * x * (3 - 2 * x); };

type Stage = { x: number; y: number; width: number; height: number; cellWidth: number; cellHeight: number };

/**
 * The outro's full-screen baseline. It grows out of the portrait's own cells, fills the screen, then becomes the
 * countdown's grid and leaves only that behind.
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
  private mark?: HTMLCanvasElement;
  private firstX = 0;
  private firstY = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d");
    const styles = getComputedStyle(canvas);
    this.ground = styles.getPropertyValue("--bg").trim();
    this.ink = styles.getPropertyValue("--ink").trim();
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
    this.mark = glyphSprite(this.ink, this.dpr, false, outro.glyphPx);
    const firstX = this.firstX = (stage.x + stage.cellWidth / 2) % stepX, firstY = this.firstY = (stage.y + stage.cellHeight / 2) % stepY;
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

  private plus(x: number, y: number, alpha: number, scale = 1) {
    blitGlyph(this.ctx!, this.mark!, x, y, 0, scale, alpha, outro.glyphPx / 2 + 2, this.dpr);
  }

  /** Beat 2: marks radiate from the portrait until they fill the screen. `inner` fades in the marks inside the frame. */
  spread(amount: number, inner: number) {
    if (!this.ctx) return;
    this.begin();
    const reach = amount * (this.farthest + outro.ringPx);
    for (let i = 0; i < this.count; i++) {
      const d = this.distance[i];
      const alpha = ANOMALY_X.baseline.opacity * (d === 0 ? inner : smooth((reach - d) / outro.ringPx));
      if (alpha <= .004) continue;
      this.plus(this.x[i], this.y[i], alpha);
    }
  }

  /**
   * Beat 3: the lattice eases onto the countdown's own cells (`join` 0 to 1), then scrolls with them while the marks
   * around that grid fade diagonally (`clear` 0 to 1). From `joinY` on the countdown draws the cells they share.
   */
  land(join: number, clear: number, scroll: number, joinY: number, field: typeof gridLanding.field) {
    if (!this.ctx) return;
    this.begin();
    const { firstX, firstY, stepX, stepY, width, height } = this;
    const joined = join >= 1, ease = smooth(join), gone = clampUnit(clear), opacity = ANOMALY_X.baseline.opacity;
    // Without a measured countdown the grid keeps its lattice and only fades.
    const { left, top, cell, cols, rows } = field ?? { left: firstX - stepX / 2, top: firstY - stepY / 2 + joinY, cell: stepX, cols: 0, rows: 0 };
    const restTop = top - joinY, y = joined ? top - scroll : restTop;
    // Pair the mark nearest the middle of the screen with the closest cell; the rest follow by index.
    const midCol = Math.round((width / 2 - firstX) / stepX), midRow = Math.round((height / 2 - firstY) / stepY);
    const shiftCol = Math.round((firstX + midCol * stepX - left) / cell - .5) - midCol;
    const shiftRow = Math.round((firstY + midRow * stepY - restTop) / cell - .5) - midRow;
    const endCol = Math.max(Math.ceil((width - left) / cell), shiftCol + Math.ceil(width / stepX));
    const endRow = Math.max(Math.ceil((height - y) / cell), shiftRow + Math.ceil(height / stepY));
    const scale = 1 + (Math.min(outro.glyphPx, cell * ANOMALY_X.glyph.maxCell) / outro.glyphPx - 1) * ease;
    for (let row = Math.min(Math.floor(-y / cell), shiftRow); row <= endRow; row++) {
      const fromY = firstY + (row - shiftRow) * stepY, py = fromY + (y + (row + .5) * cell - fromY) * ease;
      if (py < -stepY || py > height + stepY) continue;
      for (let col = Math.min(Math.floor(-left / cell), shiftCol); col <= endCol; col++) {
        if (joined && row >= 0 && row < rows && col >= 0 && col < cols) continue;
        const fromX = firstX + (col - shiftCol) * stepX, px = fromX + (left + (col + .5) * cell - fromX) * ease;
        if (px < -stepX || px > width + stepX) continue;
        const alpha = opacity * (1 - smooth((gone - clampUnit((px + py) / (width + height)) * (1 - outro.soft)) / outro.soft));
        if (alpha > .004) this.plus(px, py, alpha, scale);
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
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = this.ground;
      ctx.fillRect(x, y, size + .5, size + .5);
      this.plus(x + size / 2, y + size / 2, alpha * ANOMALY_X.baseline.opacity);
    }
  }
}

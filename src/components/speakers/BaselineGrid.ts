import { clampUnit } from "@/lib/baseline";
import { ANOMALY_X } from "@/lib/anomalyX";
import { speakersSection as config } from "@/data/speakers";

const { outro, portrait } = config;
const smooth = (t: number) => { const x = clampUnit(t); return x * x * (3 - 2 * x); };
const diagonal = Math.SQRT1_2;

export type Box = { x: number; y: number; width: number; height: number };
type Stage = Box & { cellWidth: number; cellHeight: number };

/**
 * The outro's full-screen baseline. It grows out of the portrait's own cells, then covers Team and opens it tile by tile.
 * Team keeps its real DOM and lens underneath, so this canvas only ever paints ground and marks over it.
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
  /** Tile index per mark, -1 for marks that sit on open ground. */
  private tile = new Int16Array(0);
  private tiles: Box[] = [];
  private delays = new Float32Array(0);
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

  /** `stage` and `tiles` are in viewport px, as they sit while each section is held. */
  layout(width: number, height: number, stage: Stage, tiles: Box[]) {
    if (!this.ctx) return;
    this.width = width;
    this.height = height;
    this.dpr = Math.min(portrait.maxDpr, devicePixelRatio || 1);
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    // Every second portrait cell continues the lattice, which brings it to About's density.
    const stepX = Math.max(4, stage.cellWidth * outro.cellRatio), stepY = Math.max(4, stage.cellHeight * outro.cellRatio);
    const firstX = (stage.x + stage.cellWidth / 2) % stepX, firstY = (stage.y + stage.cellHeight / 2) % stepY;
    const cols = Math.ceil((width - firstX) / stepX), rows = Math.ceil((height - firstY) / stepY);
    this.count = cols * rows;
    this.x = new Float32Array(this.count);
    this.y = new Float32Array(this.count);
    this.distance = new Float32Array(this.count);
    this.tile = new Int16Array(this.count);
    this.tiles = tiles;
    this.farthest = 1;
    for (let i = 0; i < this.count; i++) {
      const x = this.x[i] = firstX + (i % cols) * stepX, y = this.y[i] = firstY + Math.floor(i / cols) * stepY;
      const dx = Math.max(stage.x - x, 0, x - stage.x - stage.width), dy = Math.max(stage.y - y, 0, y - stage.y - stage.height);
      this.distance[i] = Math.hypot(dx, dy);
      this.farthest = Math.max(this.farthest, this.distance[i]);
      this.tile[i] = tiles.findIndex(t => x >= t.x && x < t.x + t.width && y >= t.y && y < t.y + t.height);
    }
    // Diagonal wave from the top-left tile.
    const left = Math.min(...tiles.map(t => t.x)), top = Math.min(...tiles.map(t => t.y));
    const reach = Math.max(1, ...tiles.map(t => t.x - left + t.y - top));
    this.delays = Float32Array.from(tiles, t => (t.x - left + t.y - top) / reach * outro.wave);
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

  /** Beat 3: marks over each tile turn into a red "×", then the tile's photo opens through them, top row first. */
  resolve(amount: number) {
    if (!this.ctx) return;
    const ctx = this.begin();
    // Everything that is not a tile, the heading included, clears last.
    ctx.globalAlpha = 1 - smooth((amount - outro.headingFrom) / (1 - outro.headingFrom));
    ctx.fillStyle = this.ground;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.globalAlpha = 1;
    this.tiles.forEach((box, index) => {
      const open = this.open(amount, index);
      if (open <= 0) return;
      if (open >= 1) { ctx.clearRect(box.x, box.y, box.width, box.height); return; }
      const cols = Math.max(1, Math.round(box.width / outro.tileCellPx)), rows = Math.max(1, Math.round(box.height / outro.tileCellPx));
      const w = box.width / cols, h = box.height / rows;
      for (let row = 0; row < rows; row++) {
        const grow = clampUnit(open * 1.6 - .6 * row / rows);
        if (grow <= 0) break;
        for (let col = 0; col < cols; col++)
          ctx.clearRect(box.x + (col + .5 - grow / 2) * w, box.y + (row + .5 - grow / 2) * h, w * grow, h * grow);
      }
    });
    const rest = 1 - smooth((amount - .3) / .5);
    ctx.lineWidth = ANOMALY_X.glyph.stroke;
    ctx.strokeStyle = this.red;
    ctx.fillStyle = this.ink;
    for (let i = 0; i < this.count; i++) {
      const tile = this.tile[i], local = tile < 0 ? 0 : this.local(amount, tile);
      if (local <= 0) {
        const alpha = ANOMALY_X.baseline.opacity * (tile < 0 ? rest : 1);
        if (alpha <= .004) continue;
        ctx.globalAlpha = alpha;
        this.plus(this.x[i], this.y[i]);
        continue;
      }
      const open = this.open(amount, tile);
      if (open >= 1) continue;
      const pop = clampUnit(local / .22);
      ctx.globalAlpha = 1 - open;
      this.cross(this.x[i], this.y[i], pop < .55 ? ANOMALY_X.anomaly.popPeak * pop / .55 + .2 : ANOMALY_X.anomaly.scale);
    }
  }

  private local(amount: number, tile: number) { return clampUnit((amount - this.delays[tile]) / outro.tile); }
  private open(amount: number, tile: number) { return clampUnit((this.local(amount, tile) - .25) / .75); }

  /** Phones: the grid covers Team from `top` down and fades in one diagonal wave. */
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

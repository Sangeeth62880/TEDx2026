import { ANOMALY_X, gridTier } from "./anomalyX";
import { clampUnit } from "./baseline";
import { glyphSprite } from "./plusGrid";
import { nextFrame } from "./scroll";

/** The diagonal "+" wave: full screen between home and Team, and over the section that follows Speakers. */
export const GRID_WAVE = {
  coverMs: 450,
  clearMs: 450,
  /** Share of the wave each cell spends fading. */
  soft: .28,
  glyphOpacity: ANOMALY_X.baseline.opacity,
  /** The Speakers outro: the next section's top, as viewport fractions, where the grid starts and finishes clearing. */
  section: { from: .92, to: .3 },
} as const;

/** A 2D canvas of opaque cells, each carrying one baseline "+". */
export class GridWave {
  private readonly ctx: CanvasRenderingContext2D;
  private plus?: HTMLCanvasElement;
  private ground = "";
  private dpr = 1;
  private cell = 1;
  private cols = 0;
  private rows = 0;
  private stop?: () => void;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
  }

  resize(width: number, height: number) {
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    this.cell = width / ANOMALY_X.grid[gridTier(innerWidth)].cols;
    this.cols = Math.ceil(width / this.cell - .01);
    this.rows = Math.ceil(height / this.cell);
    const styles = getComputedStyle(document.documentElement);
    this.ground = styles.getPropertyValue("--bg").trim();
    this.plus = glyphSprite(styles.getPropertyValue("--ink").trim(), this.dpr, false, Math.min(ANOMALY_X.glyph.size, this.cell * ANOMALY_X.glyph.maxCell));
  }

  /** progress 0 to 1. "cover" brings cells in, "clear" takes them out; both run from the top left, or the bottom right when reversed. */
  draw(progress: number, phase: "cover" | "clear", reversed = false) {
    const { ctx, cols, rows, dpr, plus } = this;
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!plus) return;
    const size = this.cell * dpr, span = Math.max(1, cols + rows - 2), { soft } = GRID_WAVE;
    ctx.fillStyle = this.ground;
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const order = (col + row) / span;
      const passed = clampUnit((progress - (reversed ? 1 - order : order) * (1 - soft)) / soft);
      const alpha = phase === "cover" ? passed : 1 - passed;
      if (alpha <= 0) continue;
      const x = Math.round(col * size), y = Math.round(row * size);
      ctx.globalAlpha = alpha;
      ctx.fillRect(x, y, Math.round((col + 1) * size) - x, Math.round((row + 1) * size) - y);
      ctx.globalAlpha = alpha * GRID_WAVE.glyphOpacity;
      ctx.drawImage(plus, Math.round((col + .5) * size - plus.width / 2), Math.round((row + .5) * size - plus.height / 2));
    }
  }

  /** Plays one phase over the viewport. Always settles, even if the ticker sleeps in a hidden tab. */
  play(phase: "cover" | "clear", reversed: boolean): Promise<void> {
    this.stop?.();
    const duration = phase === "cover" ? GRID_WAVE.coverMs : GRID_WAVE.clearMs;
    this.canvas.dataset.routeGrid = phase;
    this.resize(innerWidth, innerHeight);
    return new Promise(resolve => {
      const start = performance.now();
      let cancel: (() => void) | undefined;
      const finish = () => {
        clearTimeout(deadline);
        cancel?.();
        this.stop = undefined;
        this.draw(1, phase, reversed);
        resolve();
      };
      const deadline = setTimeout(finish, duration + 150);
      this.stop = finish;
      const step = (now: number) => {
        const progress = Math.max(0, now - start) / duration;
        if (progress >= 1) { finish(); return; }
        this.draw(progress, phase, reversed);
        cancel = nextFrame(step);
      };
      step(start);
    });
  }

  hide() {
    this.stop?.();
    this.canvas.dataset.routeGrid = "idle";
    this.canvas.width = this.canvas.height = 0;
  }
}

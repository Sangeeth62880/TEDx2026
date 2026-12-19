import { clampUnit } from "@/lib/baseline";
import { getQuality } from "@/lib/performance";
import { speakersSection as config } from "@/data/speakers";

const { portrait, change, band } = config;
const ink = "#edece7", red = "#e02d2d";
/** The hero's duotone, from near black through deep red and red to off-white. */
const ramp = [[14, 13, 15], [74, 10, 13], [224, 45, 45], [237, 236, 231]];
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

type Source = { image: HTMLImageElement; revealed: boolean };
type Baked = {
  /** The resting portrait, and the treatment the drifting band shows through it. */
  main: HTMLCanvasElement;
  alt: HTMLCanvasElement;
  /** Luminance per cell, sampled once per layout. */
  grid: Float32Array;
  color: string;
};

/** Rows resolve or break independently: 0 is the outgoing image, .5 the baseline "+", 1 the incoming image. */
type Mode = { kind: "idle" } | { kind: "change"; from: number; start: number } | { kind: "scan"; y: number; trail: number } | { kind: "break"; amount: number };

function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext("2d", { willReadFrequently: true })! };
}

function duotone(data: Uint8ClampedArray, i: number, value: number) {
  const position = clampUnit(value) * 3, stop = Math.min(2, Math.floor(position)), t = position - stop;
  for (let c = 0; c < 3; c++) data[i + c] = ramp[stop][c] + (ramp[stop + 1][c] - ramp[stop][c]) * t;
  data[i + 3] = 255;
}

function gray(data: Uint8ClampedArray, i: number, value: number) {
  const level = clampUnit((value - .5) * portrait.contrast + .5);
  for (let c = 0; c < 3; c++) data[i + c] = ramp[0][c] + (ramp[3][c] - ramp[0][c]) * level;
  data[i + 3] = 255;
}

/**
 * The single canvas behind every portrait. Portraits and their luminance grids are baked once per layout, so a frame
 * only copies row strips and fills small rects. It has no loop of its own: the section's gsap.ticker callback draws it.
 */
export class PortraitStage {
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly sources: (Source | undefined)[] = [];
  private readonly baked: (Baked | undefined)[] = [];
  private mode: Mode = { kind: "idle" };
  private shown = 0;
  private width = 0;
  private height = 0;
  private cols = 0;
  private rows = 0;
  private dpr = 1;
  private dirty = true;
  private bandAt = 0;
  private lastDraw = 0;
  private banded = false;
  private fade = 1;

  /** `plain` swaps the grid transition for a short crossfade (reduced motion). */
  constructor(private readonly canvas: HTMLCanvasElement, private readonly plain: boolean) {
    this.ctx = canvas.getContext("2d");
  }

  get current() { return this.shown; }
  get changing() { return this.mode.kind === "change"; }
  get cellWidth() { return this.width / Math.max(1, this.cols); }
  get cellHeight() { return this.height / Math.max(1, this.rows); }

  /** Sizes the canvas and re-bakes every loaded portrait, one per task so no single task runs long. */
  resize(width: number, height: number, cell: number) {
    const dpr = Math.min(portrait.maxDpr, devicePixelRatio || 1);
    if (!this.ctx || width < 1 || height < 1 || (width === this.width && height === this.height && dpr === this.dpr)) return;
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.cols = Math.max(1, Math.round(width / cell));
    this.rows = Math.max(1, Math.round(height / cell));
    this.baked.length = 0;
    this.dirty = true;
    this.sources.forEach((source, index) => { if (source) this.queue(index); });
  }

  load(index: number, image: HTMLImageElement, revealed: boolean) {
    this.sources[index] = { image, revealed };
    this.queue(index);
  }

  private pending = new Set<number>();
  private timer?: ReturnType<typeof setTimeout>;
  private queue(index: number) {
    this.pending.add(index);
    this.timer ??= setTimeout(this.work);
  }
  private work = () => {
    this.timer = undefined;
    // The portrait on screen first.
    const next = this.pending.has(this.shown) ? this.shown : this.pending.values().next().value;
    if (next === undefined) return;
    this.pending.delete(next);
    const source = this.sources[next];
    if (source && this.width && this.ctx) {
      this.baked[next] = this.bake(source, next);
      this.dirty = true;
      if (next === this.shown) this.canvas.dataset.painted = "";
    }
    if (this.pending.size) this.timer = setTimeout(this.work);
  };

  private bake({ image, revealed }: Source, index: number): Baked {
    const { width, height } = this.canvas;
    const main = surface(width, height), alt = surface(width, height);
    if (revealed) this.drawPhoto(main.ctx, image);
    else this.drawSubject(main.ctx, image, index);
    const pixels = main.ctx.getImageData(0, 0, width, height), data = pixels.data;
    const other = alt.ctx.createImageData(width, height);
    for (let i = 0; i < data.length; i += 4) {
      const light = (data[i] * .2126 + data[i + 1] * .7152 + data[i + 2] * .0722) / 255;
      if (revealed) {
        gray(data, i, light);
        duotone(other.data, i, light * 1.05);
      } else gray(other.data, i, Math.min(1, light * 2.2));
    }
    if (revealed) main.ctx.putImageData(pixels, 0, 0);
    alt.ctx.putImageData(other, 0, 0);
    const small = surface(this.cols, this.rows);
    small.ctx.imageSmoothingQuality = "high";
    small.ctx.drawImage(main.canvas, 0, 0, this.cols, this.rows);
    const samples = small.ctx.getImageData(0, 0, this.cols, this.rows).data;
    const grid = new Float32Array(this.cols * this.rows);
    const gain = revealed ? 1 : 2.4;
    for (let i = 0; i < grid.length; i++)
      grid[i] = clampUnit((samples[i * 4] * .2126 + samples[i * 4 + 1] * .7152 + samples[i * 4 + 2] * .0722) / 255 * gain);
    return { main: main.canvas, alt: alt.canvas, grid, color: revealed ? ink : red };
  }

  /** Cover crop, kept towards the top so faces stay in frame. */
  private drawPhoto(ctx: CanvasRenderingContext2D, image: HTMLImageElement) {
    const { width, height } = ctx.canvas;
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, (width - w) / 2, (height - h) * .2, w, h);
  }

  /**
   * The faceless subject: the hero figure with its face dragged into vertical smears, a dusty off-white rim and a few
   * displaced slices. The seed moves the framing and the damage, so neighbouring slots are not the same picture.
   */
  private drawSubject(ctx: CanvasRenderingContext2D, image: HTMLImageElement, index: number) {
    const { width, height } = ctx.canvas;
    const random = seeded(977 + index * 7919);
    const cropHeight = image.naturalHeight * (.94 - .1 * (index % 3) / 2);
    const cropWidth = cropHeight * width / height;
    const cropX = image.naturalWidth * .501 - cropWidth / 2 + (index % 3 - 1) * cropWidth * .05;
    const cropY = image.naturalHeight * .07;
    const figure = surface(width, height);
    if (index % 2) { figure.ctx.translate(width, 0); figure.ctx.scale(-1, 1); }
    figure.ctx.drawImage(image, cropX, cropY, cropWidth, cropHeight, 0, 0, width, height);
    const source = figure.ctx.getImageData(0, 0, width, height).data;
    const output = ctx.createImageData(width, height), data = output.data;
    const px = Math.max(1, Math.round(this.dpr)), rim = Math.round(5 * this.dpr);
    // Smear columns: neighbours share a drag length that wanders, with occasional long streaks.
    const drag = new Float32Array(Math.ceil(width / px) + 1);
    let wander = .5;
    for (let i = 0; i < drag.length; i++) {
      wander = clampUnit(wander + (random() - .5) * .34);
      drag[i] = (.02 + .085 * wander + (random() > .93 ? .07 : 0)) * height;
    }
    const slices = Array.from({ length: 4 }, (_, i) => {
      const top = .2 + i * .19 + random() * .08;
      return { top, bottom: top + .012 + random() * .03, shift: Math.round((random() - .5) * .16 * width) };
    });
    const alphaAt = (x: number, y: number) => x < 0 || y < 0 || x >= width || y >= height ? 0 : source[(y * width + x) * 4 + 3];
    for (let y = 0; y < height; y += px) {
      const row = y / height, slice = slices.find(s => row >= s.top && row < s.bottom);
      const face = clampUnit((row - .3) / .1) * clampUnit((.78 - row) / .1);
      for (let x = 0; x < width; x += px) {
        const sx = x + (slice?.shift ?? 0);
        const pull = Math.round(drag[Math.floor(x / px)] * face / px) * px;
        const inside = alphaAt(sx, y) > 127;
        let value = 0, tone = 0;
        if (inside && sx >= 0 && sx < width) {
          // The brightest of the pixels above wins, which drags highlights down into streaks and loses the features.
          for (let step = 0; step <= 4; step++) {
            const sy = Math.max(0, y - Math.round(pull * step / 4));
            if (alphaAt(sx, sy) < 127) continue;
            value = Math.max(value, source[(sy * width + sx) * 4] / 255 * (1 - step * .09));
          }
          const threshold = (bayer[(y / px % 4) * 4 + x / px % 4] + .5) / 16;
          const grain = random();
          value = value * (.74 + .42 * grain) * (value > threshold * .62 ? 1 : .42);
          tone = value * .74;
          const edge = !alphaAt(sx - rim, y) || !alphaAt(sx + rim, y) || !alphaAt(sx, y - rim);
          if (edge && random() > .36) tone = .72 + random() * .28;
        } else {
          // Dust off the silhouette, densest against the edge.
          const near = alphaAt(sx - rim, y) || alphaAt(sx + rim, y) || alphaAt(sx, y + rim);
          const far = near || alphaAt(sx - rim * 3, y) || alphaAt(sx + rim * 3, y) || alphaAt(sx, y + rim * 3);
          const speck = random();
          if (near && speck > .72) tone = .7 * speck;
          else if (far && speck > .965) tone = .62 * speck;
          else tone = .035 * random();
        }
        for (let yy = y; yy < Math.min(height, y + px); yy++) for (let xx = x; xx < Math.min(width, x + px); xx++)
          duotone(data, (yy * width + xx) * 4, tone);
      }
    }
    ctx.putImageData(output, 0, 0);
  }

  /** Shows a portrait at once. */
  set(index: number) {
    if (index === this.shown && this.mode.kind === "idle") return;
    this.shown = index;
    this.rest();
  }

  /** Breaks the current portrait into the grid and resolves the next one out of it. */
  change(index: number, now: number) {
    this.mode = { kind: "change", from: this.shown, start: now };
    this.shown = index;
    this.dirty = true;
  }

  /** Intro: rows above the line have resolved. `y` is the line in stage space. */
  scan(y: number, trail: number) {
    this.mode = { kind: "scan", y, trail };
    this.dirty = true;
  }

  /** Outro: 0 is the portrait, 1 the bare grid. `fade` hands the grid over to the full-screen one. */
  breakUp(amount: number, fade: number) {
    this.mode = { kind: "break", amount };
    this.fade = fade;
    this.dirty = true;
  }

  rest() {
    if (this.mode.kind === "idle") return;
    this.mode = { kind: "idle" };
    this.fade = 1;
    this.dirty = true;
  }

  /** 0 to 1 through a running change. */
  progress(now: number) {
    return this.mode.kind === "change" ? clampUnit((now - this.mode.start) / (this.plain ? change.crossfadeMs : change.ms)) : 1;
  }

  /** `band`: "run" drifts, "hold" freezes it in place while another effect owns the shared anomaly lock. */
  draw(now: number, idleBand: "run" | "hold" | "off") {
    const ctx = this.ctx;
    const elapsed = Math.min(64, now - this.lastDraw);
    this.lastDraw = now;
    if (!ctx || !this.cols) return;
    const bandOn = config.flags.SPEAKER_SCAN_BAND && idleBand !== "off" && this.mode.kind === "idle" && getQuality().sections;
    const moving = bandOn && idleBand === "run";
    if (moving) this.bandAt = (this.bandAt + elapsed / band.ms) % 1;
    if (!this.dirty && !moving && !this.changing && bandOn === this.banded) return;
    this.banded = bandOn;
    this.dirty = false;
    const { width, height } = this.canvas;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, width, height);
    const current = this.baked[this.shown];

    if (this.mode.kind === "idle") {
      if (!current) { for (let row = 0; row < this.rows; row++) this.row(row, .5); return; }
      ctx.drawImage(current.main, 0, 0);
      if (bandOn) {
        const h = Math.round(height * band.height), y = Math.round((height + h) * this.bandAt) - h;
        const top = Math.max(0, y), bottom = Math.min(height, y + h);
        if (bottom > top) {
          ctx.globalAlpha = band.opacity;
          ctx.drawImage(current.alt, 0, top, width, bottom - top, 0, top, width, bottom - top);
        }
      }
      return;
    }

    const ch = this.cellHeight, spread = change.spread;
    if (this.mode.kind === "scan") {
      const { y, trail } = this.mode;
      for (let row = 0; row < this.rows; row++) {
        if (row * ch > y) break;
        this.row(row, .5 + .5 * clampUnit((y - (row + .5) * ch) / trail), undefined, current);
      }
    } else if (this.mode.kind === "break") {
      const { amount } = this.mode;
      for (let row = 0; row < this.rows; row++)
        this.row(row, .5 * clampUnit(amount * (1 + spread) - spread * row / this.rows), current);
    } else {
      const t = this.progress(now), from = this.baked[this.mode.from];
      if (this.plain) {
        if (from) ctx.drawImage(from.main, 0, 0);
        ctx.globalAlpha = t;
        if (current) ctx.drawImage(current.main, 0, 0);
      } else for (let row = 0; row < this.rows; row++)
        this.row(row, clampUnit(t * (1 + spread) - spread * row / this.rows), from, current);
      // The scan line leads the incoming portrait.
      const lead = (t * (1 + spread) - .5) / spread;
      if (!this.plain && lead > 0 && lead < 1) {
        ctx.globalAlpha = 1;
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.fillStyle = red;
        ctx.fillRect(0, Math.round(lead * this.height), this.width, 1);
      }
      if (t >= 1) {
        this.mode = { kind: "idle" };
        this.dirty = true;
      }
    }
    ctx.globalAlpha = 1;
  }

  /** One row of cells at `u`: image, luminance glyphs, baseline "+", luminance glyphs, image. */
  private row(row: number, u: number, from?: Baked, to?: Baked) {
    const ctx = this.ctx!, { width, height } = this.canvas;
    const source = u < .5 ? from : to;
    // Distance from the baseline state: 0 is a plain "+", 1 the image.
    const d = Math.abs(u - .5) * 2;
    const imageMix = source ? clampUnit((d - .6) / .4) : 0, toneMix = source ? clampUnit(d / .6) : 0;
    if (source && imageMix > 0) {
      const top = Math.round(row * height / this.rows), bottom = Math.round((row + 1) * height / this.rows);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = imageMix;
      ctx.drawImage(source.main, 0, top, width, bottom - top, 0, top, width, bottom - top);
    }
    if (imageMix >= 1 || this.fade <= 0) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = source && toneMix > .08 ? source.color : ink;
    const cw = this.cellWidth, ch = this.cellHeight, { size, opacity, stroke } = portrait.baseline;
    const y = (row + .5) * ch, visible = (1 - imageMix) * this.fade;
    for (let col = 0; col < this.cols; col++) {
      const light = source ? source.grid[row * this.cols + col] : 0;
      const length = cw * (size + (.2 + .85 * light - size) * toneMix);
      const weight = stroke + (.7 + 2.3 * light - stroke) * toneMix;
      const x = (col + .5) * cw;
      ctx.globalAlpha = visible * (opacity + (.06 + .94 * light - opacity) * toneMix);
      ctx.fillRect(x - length / 2, y - weight / 2, length, weight);
      ctx.fillRect(x - weight / 2, y - length / 2, weight, length);
    }
  }

  destroy() {
    clearTimeout(this.timer);
    this.pending.clear();
    this.sources.length = this.baked.length = 0;
    delete this.canvas.dataset.painted;
  }
}

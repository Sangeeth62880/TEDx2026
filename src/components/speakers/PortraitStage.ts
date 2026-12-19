import { clampUnit } from "@/lib/baseline";
import type { DenseElement } from "@/lib/blankCheck";
import { getQuality } from "@/lib/performance";
import { speakersSection as config } from "@/data/speakers";

const { portrait, change, band } = config;
/** The hero's duotone, from near black through deep red and red to off-white. */
const ramp = [[14, 13, 15], [74, 10, 13], [224, 45, 45], [237, 236, 231]];
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

type Source = { image: HTMLImageElement; revealed: boolean };
type Baked = {
  /** The resting portrait, and the treatment the drifting band shows through it. */
  main: HTMLCanvasElement;
  alt: HTMLCanvasElement;
};

type Mode = { kind: "idle" } | { kind: "change"; from: number; start: number };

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
 * The single canvas behind every portrait. Portraits are baked once per layout, so a frame only copies them. It has no loop of its own: the section's gsap.ticker callback draws it.
 */
export class PortraitStage {
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly sources: (Source | undefined)[] = [];
  private readonly baked: (Baked | undefined)[] = [];
  private mode: Mode = { kind: "idle" };
  private shown = 0;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private dirty = true;
  private bandAt = 0;
  private lastDraw = 0;
  private banded = false;

  /** `plain` crossfades faster and without the settle (reduced motion). */
  constructor(private readonly canvas: HTMLCanvasElement, private readonly plain: boolean) {
    this.ctx = canvas.getContext("2d");
  }

  get current() { return this.shown; }
  get changing() { return this.mode.kind === "change"; }

  /** Sizes the canvas and re-bakes every loaded portrait, one per task so no single task runs long. */
  resize(width: number, height: number) {
    const dpr = Math.min(portrait.maxDpr, devicePixelRatio || 1);
    if (!this.ctx || width < 1 || height < 1 || (width === this.width && height === this.height && dpr === this.dpr)) return;
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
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
    return { main: main.canvas, alt: alt.canvas };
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

  /** Crossfades from the current portrait to the next one. */
  change(index: number, now: number) {
    this.mode = { kind: "change", from: this.shown, start: now };
    this.shown = index;
    this.dirty = true;
  }

  rest() {
    if (this.mode.kind === "idle") return;
    this.mode = { kind: "idle" };
    this.dirty = true;
  }

  /** 0 to 1 through a running change. */
  progress(now: number) {
    return this.mode.kind === "change" ? clampUnit((now - this.mode.start) / (this.plain ? change.reducedMs : change.ms)) : 1;
  }

  /** `band`: "run" drifts, "hold" freezes it in place while another effect owns the shared anomaly lock. */
  draw(now: number, idleBand: "run" | "hold" | "off") {
    const ctx = this.ctx;
    const elapsed = Math.min(64, now - this.lastDraw);
    this.lastDraw = now;
    if (!ctx || !this.width) return;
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
    (this.canvas as DenseElement).isDense = Boolean(current);

    if (this.mode.kind === "idle") {
      if (!current) return;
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

    // The two weights always add up to one full portrait, so the frame never dips towards black.
    const t = this.progress(now), from = this.baked[this.mode.from];
    if (from) {
      ctx.globalAlpha = current ? 1 - t : 1;
      ctx.drawImage(from.main, 0, 0);
    }
    if (current) {
      const scale = this.plain ? 1 : change.scale + (1 - change.scale) * (1 - (1 - t) ** 2);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = from ? t : 1;
      ctx.drawImage(current.main, (1 - scale) * width / 2, (1 - scale) * height / 2, width * scale, height * scale);
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.globalAlpha = 1;
    if (t >= 1) {
      this.mode = { kind: "idle" };
      this.dirty = true;
    }
  }

  destroy() {
    clearTimeout(this.timer);
    this.pending.clear();
    this.sources.length = this.baked.length = 0;
    delete this.canvas.dataset.painted;
  }
}

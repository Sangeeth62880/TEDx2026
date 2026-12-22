import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { claimAnomaly, hasActiveAnomaly, motionPriority } from "@/lib/motion";
import { baselineRotation, blitGlyph, glyphSprite } from "@/lib/grid/glyphs";
import { ANOMALY_X, anomalyX, computeLayout, scanX, type XLayout } from "@/lib/anomalyX";

const C = ANOMALY_X;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const random = (a: number, b: number) => a + Math.random() * (b - a);
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

/**
 * About's marks: from the clearing study, sized to the cell so 42 columns still read as marks. The resting "×" has its
 * own sprite, drawn rotated and swollen as vectors, so it stays crisp; the rotated "+" is only seen mid-turn.
 */
function markSprites(ink: string, red: string, dpr: number, cell: number) {
  const { scale, base, growth, stroke, heavyFrom } = C.marks;
  // Sprite edges (mark + 4px) are even whole pixels, so a mark on a whole-pixel cell centre blits 1:1, unresampled.
  const even = (mark: number) => Math.max(2, 2 * Math.round((mark + 4) / 2)) - 4;
  const size = even(Math.min(cell * scale, base + (cell - 14) * growth)), width = cell > heavyFrom ? stroke[1] : stroke[0];
  const swollen = even(size * (1 + C.turn.swell));
  return {
    plus: glyphSprite(ink, dpr, false, size, width), red: glyphSprite(red, dpr, false, size, width), size: size + 4,
    cross: glyphSprite(red, dpr, true, swollen, width), crossSize: swollen + 4,
  };
}

/**
 * The About panel ("the clearing"): one 2D canvas of "+" marks over the whole frame. The hero's dust turns the X's
 * cells into red "×", and a block of cells drops out to make room for the statement. It runs on the shared
 * gsap.ticker (the project's single loop) only while the panel is near the viewport, and reads scroll progress from
 * the shared store.
 */
export class AnomalyXField {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly resize: ResizeObserver;
  private readonly visibility: IntersectionObserver;
  private readonly nearby: IntersectionObserver;
  // Flat per-cell state, grown with the grid (rows follow the panel's height).
  private capacity = 0;
  private x = new Float32Array(0);
  private y = new Float32Array(0);
  /** 0 = "+", 1 = red "×". */
  private turn = new Float32Array(0);
  /** Seconds after the clearing opens before this cell drops out. */
  private dropAt = new Float32Array(0);
  private lum = new Float32Array(0);
  private layout?: XLayout;
  private sprites?: ReturnType<typeof markSprites>;
  /** When the clearing opened (performance.now), or Infinity while it is closed. */
  private clearedAt = Infinity;
  private dpr = 1;
  private width = 0;
  private height = 0;
  private running = false;
  private lastTime = 0;
  private glitch?: { from: number; to: number; shift: number; until: number; release: () => void };
  private nextGlitch = 0;
  private lastGlitch = -Infinity;
  private debounce?: ReturnType<typeof setTimeout>;
  private photos?: { images: HTMLImageElement[]; maps: Float32Array[]; index: number; wipeAt: number };
  private disposed = false;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly panel: HTMLElement,
    private readonly text: HTMLElement, private readonly section: HTMLElement, private readonly reduced: boolean) {
    this.ctx = canvas.getContext("2d")!;
    // The panel's size sets the grid; the statement's (web font swap) sets the clearing.
    this.resize = new ResizeObserver(() => {
      clearTimeout(this.debounce);
      // The first layout is immediate so nothing renders against a stale grid.
      if (!this.layout) this.relayout();
      else this.debounce = setTimeout(() => this.relayout(), C.resizeDebounceMs);
    });
    this.resize.observe(panel);
    this.resize.observe(text);
    // Reduced motion: the clearing is simply open.
    if (reduced) section.toggleAttribute("data-cleared", true);
    this.visibility = new IntersectionObserver(([entry]) => this.setRunning(entry.isIntersecting), { rootMargin: "50% 0px" });
    this.visibility.observe(panel);
    this.nearby = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && C.photos.SHOW_ARCHIVE_IN_X && !this.reduced) void this.loadPhotos();
    }, { rootMargin: "100% 0px" });
    this.nearby.observe(panel);
    panel.addEventListener("pointerdown", this.onTap);
  }

  private relayout() {
    const width = this.panel.clientWidth, height = this.panel.clientHeight;
    if (this.disposed || width < 1 || height < 1) return;
    this.width = width;
    this.height = height;
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    const text = this.text;
    const layout = computeLayout(width, height, innerWidth, textWidth => {
      text.style.width = `${textWidth}px`;
      return text.offsetHeight;
    });
    text.style.top = `${layout.textTop}px`;
    this.layout = layout;
    anomalyX.layout = layout;
    anomalyX.measure();
    const styles = getComputedStyle(this.panel);
    const ink = styles.getPropertyValue("--ink").trim(), red = styles.getPropertyValue("--red").trim();
    this.sprites = markSprites(ink, red, this.dpr, layout.cell);
    const { cols, cell, padX, padY } = layout;
    const total = cols * layout.rows;
    if (total > this.capacity) {
      this.capacity = total;
      this.x = new Float32Array(total);
      this.y = new Float32Array(total);
      this.turn = new Float32Array(total);
      this.dropAt = new Float32Array(total);
      this.lum = new Float32Array(total);
    }
    const [early, late] = C.clearing.delay;
    for (let i = 0; i < total; i++) {
      const col = i % cols, row = Math.floor(i / cols);
      this.x[i] = padX + (col + .5) * cell;
      this.y[i] = padY + (row + .5) * cell;
      this.turn[i] = this.reduced ? layout.anomaly[i] : 0;
      this.dropAt[i] = C.clearing.start + early + (late - early) * hash(col, row);
      this.lum[i] = 1;
    }
    if (this.photos) this.mapPhotos();
    window.dispatchEvent(new Event("dust:wake"));
    this.draw(performance.now());
  }

  private setRunning(running: boolean) {
    if (this.reduced || running === this.running) return;
    this.running = running;
    if (running) {
      this.lastTime = performance.now();
      this.nextGlitch = this.lastTime + random(C.glitch.minDelay, C.glitch.maxDelay);
      gsap.ticker.add(this.tick);
    } else {
      gsap.ticker.remove(this.tick);
      this.settleGlitch();
    }
  }

  private tick = () => {
    const now = performance.now();
    this.draw(now);
  };

  private onTap = (event: PointerEvent) => {
    if (event.pointerType !== "touch" || this.reduced) return;
    this.startGlitch(performance.now(), motionPriority.interaction);
  };

  private startGlitch(now: number, priority: number) {
    const l = this.layout;
    if (!l || this.glitch || !l.cells.length || now - this.lastGlitch < C.glitch.minDelay) return;
    if (priority < motionPriority.interaction && hasActiveAnomaly()) return;
    const release = claimAnomaly(priority, this.settleGlitch);
    if (!release) return;
    const first = Math.floor(l.cells[0] / l.cols), last = Math.floor(l.cells[l.cells.length - 1] / l.cols);
    const band = Math.round(random(C.glitch.rows[0], C.glitch.rows[1]));
    const from = Math.floor(random(first, last - band + 2));
    const shift = Math.round(random(C.glitch.shift[0], C.glitch.shift[1])) * (Math.random() < .5 ? -1 : 1);
    this.glitch = { from, to: from + band - 1, shift, until: now + random(C.glitch.holdMs[0], C.glitch.holdMs[1]), release };
    this.lastGlitch = now;
  }

  private settleGlitch = () => {
    this.glitch?.release();
    this.glitch = undefined;
  };

  /** Opens the clearing (cells drop out, then CSS brings in the statement), or closes it again above About. */
  private setCleared(open: boolean, now: number) {
    if (open === Number.isFinite(this.clearedAt)) return;
    this.clearedAt = open ? now : Infinity;
    this.section.toggleAttribute("data-cleared", open);
  }

  private draw(now: number) {
    const l = this.layout, s = this.sprites;
    if (!l || !s || this.disposed) return;
    const ctx = this.ctx, dpr = this.dpr;
    const dt = Math.min(64, Math.max(0, now - this.lastTime));
    this.lastTime = now;
    const motion = !this.reduced;
    const p = motion ? anomalyX.progress() : undefined;
    const build = p ? p.build : 1, enter = p ? p.enter : 1, exit = p ? p.exit : 0;
    // The outro's scan line, in panel px: everything left of it is clipped (Journey shows there).
    const m = anomalyX.measured, scanning = motion && exit > 0 && !!m;
    const scan = scanning ? scanX(exit, m.width) - m.panelLeft : -Infinity;
    const lift = C.outro.bright / C.baseline.opacity - 1;

    // The clearing runs on its own clock once the headline window is mostly in, so it always finishes.
    if (motion) {
      if (enter >= C.clearing.play) this.setCleared(true, now);
      else if (enter <= C.clearing.reset) this.setCleared(false, now);
    }
    const cleared = motion ? (now - this.clearedAt) / 1000 : Infinity;

    // Idle glitch: only on the assembled X, through the shared anomaly lock.
    if (this.glitch && now >= this.glitch.until) this.settleGlitch();
    if (motion && !this.glitch && now >= this.nextGlitch) {
      if (build >= 1 && exit === 0) this.startGlitch(now, motionPriority.reveal);
      this.nextGlitch = now + random(C.glitch.minDelay, C.glitch.maxDelay);
    }

    const photoMix = this.photoMix(now);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const half = s.size / 2, crossHalf = s.crossSize / 2;
    const { cols, rows, cell } = l;
    const total = cols * rows;
    const t = now * C.baseline.noiseStep;
    const step = dt / C.turn.ms;
    for (let i = 0; i < total; i++) {
      const col = i % cols, row = (i - col) / cols;
      const order = C.scroll.gridFade * (row / Math.max(1, rows - 1) * .8 + col / Math.max(1, cols - 1) * .2);
      const ahead = this.x[i] - scan;
      if (ahead < -cell) continue;
      // Marks just ahead of the scan line are observed: they brighten before it takes them.
      const observed = scanning ? 1 - clamp(ahead / (C.outro.observe * cell)) : 0;
      let alpha = C.baseline.opacity * smooth(order, order + .4, enter) * (1 + lift * observed * observed);
      const wobble = baselineRotation(col, row, t, 0, motion);

      if (l.anomaly[i]) {
        // The cell turns to a red "×" while its dust is landed, and resolves back to "+" as the scan line nears.
        const present = !motion || (build >= l.arrival[i] && ahead > C.outro.resolve * cell);
        const k = motion ? clamp(this.turn[i] + (present ? step : -step)) : Number(present);
        this.turn[i] = k;
        if (k > 0) {
          let x = this.x[i], scale = 1 + C.turn.swell * k + C.turn.overshoot * Math.sin(k * Math.PI), sprite = s.plus;
          if (k > .5) {
            sprite = s.red;
            alpha = 1;
            if (motion) {
              const phase = now / C.anomaly.breathePeriod * Math.PI * 2 - (col + row) * .35;
              alpha = C.anomaly.breatheMin + (1 - C.anomaly.breatheMin) * (.5 + .5 * Math.sin(phase));
              if (photoMix) {
                const lum = this.lum[i];
                scale *= C.photos.scale[0] + (C.photos.scale[1] - C.photos.scale[0]) * lum;
                alpha *= C.photos.opacity[0] + (C.photos.opacity[1] - C.photos.opacity[0]) * lum;
              }
              if (this.glitch && row >= this.glitch.from && row <= this.glitch.to) x += this.glitch.shift * cell;
            }
          } else alpha += C.turn.inkLift * k;
          // At rest the "×" sprite already carries the swell: drawn at exactly 1 unless the archive layer scales it.
          if (k >= 1) blitGlyph(ctx, s.cross, x, this.y[i], 0, photoMix ? scale / (1 + C.turn.swell) : 1, alpha, crossHalf, dpr);
          else blitGlyph(ctx, sprite, x, this.y[i], wobble * (1 - k) + k * Math.PI / 4, scale, alpha, half, dpr);
          continue;
        }
      } else if (l.clear[i]) {
        // Drop-out: each cleared cell vanishes at its own moment.
        alpha *= 1 - clamp((cleared - this.dropAt[i]) / C.clearing.fade);
      }
      if (alpha <= .002) continue;
      blitGlyph(ctx, s.plus, this.x[i], this.y[i], wobble, 1, alpha, half, dpr);
    }
    ctx.globalAlpha = 1;
  }

  /** Optional archive layer: luminance per X cell, crossfaded with a diagonal wipe. Returns whether it applies. */
  private photoMix(now: number) {
    const photos = this.photos, l = this.layout;
    if (!photos || !photos.maps.length || !l) return false;
    const { intervalMs, wipeMs } = C.photos;
    if (now >= photos.wipeAt + intervalMs) {
      photos.index = (photos.index + 1) % photos.maps.length;
      photos.wipeAt = now;
    }
    const current = photos.maps[photos.index];
    const previous = photos.maps[(photos.index + photos.maps.length - 1) % photos.maps.length];
    const span = l.cols + l.rows - 2;
    for (const i of l.cells) {
      const col = i % l.cols, row = (i - col) / l.cols;
      const local = clamp((now - photos.wipeAt - (col + row) / span * wipeMs * .6) / (wipeMs * .4));
      this.lum[i] = previous[i] + (current[i] - previous[i]) * local;
    }
    return true;
  }

  private async loadPhotos() {
    if (this.photos) return;
    this.photos = { images: [], maps: [], index: 0, wipeAt: performance.now() };
    const images = await Promise.all(C.photos.sources.map(async src => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return image;
    })).catch(() => []);
    if (this.disposed || !images.length) return;
    this.photos.images = images;
    this.mapPhotos();
    ScrollTrigger.refresh();
  }

  /** Downsample each photo to the grid, grayscale, one luminance per cell. */
  private mapPhotos() {
    const l = this.layout, photos = this.photos;
    if (!l || !photos?.images.length) return;
    const canvas = document.createElement("canvas");
    canvas.width = l.cols;
    canvas.height = l.rows;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    photos.maps = photos.images.map(image => {
      const scale = Math.max(l.cols / image.naturalWidth, l.rows / image.naturalHeight);
      const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
      ctx.clearRect(0, 0, l.cols, l.rows);
      ctx.drawImage(image, (l.cols - w) / 2, (l.rows - h) / 2, w, h);
      const data = ctx.getImageData(0, 0, l.cols, l.rows).data;
      const map = new Float32Array(l.cols * l.rows);
      for (let i = 0; i < map.length; i++) map[i] = (.2126 * data[i * 4] + .7152 * data[i * 4 + 1] + .0722 * data[i * 4 + 2]) / 255;
      return map;
    });
  }

  destroy() {
    this.disposed = true;
    clearTimeout(this.debounce);
    this.resize.disconnect();
    this.visibility.disconnect();
    this.nearby.disconnect();
    this.panel.removeEventListener("pointerdown", this.onTap);
    gsap.ticker.remove(this.tick);
    this.settleGlitch();
    this.section.removeAttribute("data-cleared");
    if (anomalyX.layout === this.layout) anomalyX.layout = undefined;
  }
}

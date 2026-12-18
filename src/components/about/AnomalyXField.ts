import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { observer } from "@/lib/observer";
import { claimAnomaly, hasActiveAnomaly, motionPriority } from "@/lib/motion";
import { ANOMALY_X, anomalyX, computeLayout, exitOrder, type XLayout } from "@/lib/anomalyX";

const C = ANOMALY_X;
const DEG = Math.PI / 180;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const outCubic = (t: number) => 1 - (1 - t) ** 3;
const inOutCubic = (t: number) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const random = (a: number, b: number) => a + Math.random() * (b - a);

function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
/** 2D value noise in [-1, 1]. */
function noise(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}

function sprite(color: string, dpr: number, rotate: boolean, size: number) {
  const { stroke } = C.glyph;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.ceil((size + 4) * dpr);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(dpr, dpr);
  ctx.translate((size + 4) / 2, (size + 4) / 2);
  if (rotate) ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = color;
  ctx.lineWidth = stroke;
  ctx.lineCap = "butt";
  ctx.beginPath();
  ctx.moveTo(-size / 2, 0); ctx.lineTo(size / 2, 0);
  ctx.moveTo(0, -size / 2); ctx.lineTo(0, size / 2);
  ctx.stroke();
  return canvas;
}

/**
 * The About panel: one 2D canvas of "+" marks with a red "×" X. It runs on the shared gsap.ticker (the project's
 * single loop) only while the panel is near the viewport, and reads scroll progress from the shared store.
 */
export class AnomalyXField {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly resize: ResizeObserver;
  private readonly visibility: IntersectionObserver;
  private readonly nearby: IntersectionObserver;
  private readonly capacity = Math.max(...Object.values(C.grid).map(grid => grid.cols * grid.rows));
  // Flat per-cell state.
  private readonly x = new Float32Array(this.capacity);
  private readonly y = new Float32Array(this.capacity);
  private readonly rotation = new Float32Array(this.capacity);
  private readonly scale = new Float32Array(this.capacity);
  private readonly opacity = new Float32Array(this.capacity);
  private readonly progress = new Float32Array(this.capacity);
  private readonly isAnomaly = new Uint8Array(this.capacity);
  private readonly present = new Uint8Array(this.capacity);
  private readonly changedAt = new Float32Array(this.capacity);
  private readonly lum = new Float32Array(this.capacity);
  private layout?: XLayout;
  private sprites?: { plus: HTMLCanvasElement; plusRed: HTMLCanvasElement; cross: HTMLCanvasElement; size: number };
  private dpr = 1;
  private width = 0;
  private height = 0;
  private running = false;
  private lastTime = 0;
  private pointer = { x: -1e4, y: -1e4 };
  private glitch?: { from: number; to: number; shift: number; until: number; release: () => void };
  private nextGlitch = 0;
  private lastGlitch = -Infinity;
  private debounce?: ReturnType<typeof setTimeout>;
  private photos?: { images: HTMLImageElement[]; maps: Float32Array[]; index: number; wipeAt: number };
  private readonly fine = matchMedia("(hover: hover) and (pointer: fine)");
  private disposed = false;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly panel: HTMLElement, private readonly reduced: boolean) {
    this.ctx = canvas.getContext("2d")!;
    this.resize = new ResizeObserver(([entry]) => {
      clearTimeout(this.debounce);
      const { width, height } = entry.contentRect;
      // The first layout is immediate so nothing renders against a stale grid.
      if (!this.layout) this.relayout(width, height);
      else this.debounce = setTimeout(() => this.relayout(width, height), C.resizeDebounceMs);
    });
    this.resize.observe(panel);
    this.visibility = new IntersectionObserver(([entry]) => this.setRunning(entry.isIntersecting), { rootMargin: "50% 0px" });
    this.visibility.observe(panel);
    this.nearby = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && C.photos.SHOW_ARCHIVE_IN_X && !this.reduced) void this.loadPhotos();
    }, { rootMargin: "100% 0px" });
    this.nearby.observe(panel);
    panel.addEventListener("pointerdown", this.onTap);
  }

  private relayout(width: number, height: number) {
    if (this.disposed || width < 1 || height < 1) return;
    this.width = width;
    this.height = height;
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    const layout = computeLayout(width, height, innerWidth);
    this.layout = layout;
    anomalyX.layout = layout;
    anomalyX.measure();
    const styles = getComputedStyle(this.panel);
    const ink = styles.getPropertyValue("--ink").trim(), red = styles.getPropertyValue("--red").trim();
    // Glyphs keep ~40% of each cell clear so dense tiers read as marks, not a mesh.
    const glyph = Math.min(C.glyph.size, layout.cell * C.glyph.maxCell);
    this.sprites = {
      plus: sprite(ink, this.dpr, false, glyph), plusRed: sprite(red, this.dpr, false, glyph), cross: sprite(red, this.dpr, true, glyph),
      size: glyph + 4,
    };
    const { cols, cell, padX, padY } = layout;
    for (let i = 0; i < cols * layout.rows; i++) {
      this.x[i] = padX + (i % cols + .5) * cell;
      this.y[i] = padY + (Math.floor(i / cols) + .5) * cell;
      this.isAnomaly[i] = layout.anomaly[i];
      this.present[i] = this.progress[i] = 0;
      this.changedAt[i] = -Infinity;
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

  private draw(now: number) {
    const l = this.layout, s = this.sprites;
    if (!l || !s || this.disposed) return;
    const ctx = this.ctx, dpr = this.dpr;
    const dt = Math.min(64, Math.max(0, now - this.lastTime));
    this.lastTime = now;
    const motion = !this.reduced;
    const p = motion ? anomalyX.progress() : undefined;
    const build = p ? p.build : 1, enter = p ? p.enter : 1, exit = p ? p.exit : 0;
    // The bar exit's window runs into the Journey pin; the grid still fades while it is on screen.
    const gridExit = anomalyX.measured?.toBar ? Math.min(1, exit / (C.particles.exitBar.leave + .2)) : exit;


    // Idle glitch: only on the assembled X, through the shared anomaly lock.
    if (this.glitch && now >= this.glitch.until) this.settleGlitch();
    if (motion && !this.glitch && now >= this.nextGlitch) {
      if (build >= 1 && exit === 0) this.startGlitch(now, motionPriority.reveal);
      this.nextGlitch = now + random(C.glitch.minDelay, C.glitch.maxDelay);
    }

    // Cursor in panel space, smoothed.
    const raw = observer.getPointer();
    const panel = anomalyX.panelBox();
    const observing = motion && this.fine.matches && l.tier !== "mobile" && raw.active && raw.type !== "touch" && Boolean(panel);
    if (observing) {
      this.pointer.x += (raw.x - panel!.left - this.pointer.x) * C.cursor.lerp;
      this.pointer.y += (raw.y - panel!.top - this.pointer.y) * C.cursor.lerp;
    }
    const decay = Math.exp(-dt / (C.cursor.recoverMs / 3));
    const photoMix = this.photoMix(now);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const half = s.size / 2;
    const { cols, rows, cell } = l;
    const total = cols * rows;
    const t = now * C.baseline.noiseStep;
    for (let i = 0; i < total; i++) {
      const col = i % cols, row = (i - col) / cols;
      let x = this.x[i], y = this.y[i];
      const dx = x - this.pointer.x, dy = y - this.pointer.y;
      const distance = Math.hypot(dx, dy);
      const influence = observing ? smooth(C.cursor.radius, 0, distance) : 0;
      this.progress[i] = Math.max(influence, this.progress[i] * decay);
      const k = this.progress[i];

      if (this.isAnomaly[i]) {
        const present = Number(!motion || (build >= l.arrival[i] && exit < l.emit[i]));
        if (present !== this.present[i]) {
          this.present[i] = present;
          this.changedAt[i] = motion ? now : -Infinity;
        }
        const age = now - this.changedAt[i];
        let scale: number = C.anomaly.scale, alpha = 1;
        if (present) {
          const pop = clamp(age / C.anomaly.popMs);
          if (pop < 1) scale = pop < .55 ? C.anomaly.popPeak * outCubic(pop / .55)
            : C.anomaly.popPeak + (C.anomaly.scale - C.anomaly.popPeak) * inOutCubic((pop - .55) / .45);
        } else {
          alpha = 1 - clamp(age / C.anomaly.fadeMs);
          if (alpha <= 0) continue;
        }
        if (motion) {
          const phase = now / C.anomaly.breathePeriod * Math.PI * 2 - (col + row) * .35;
          alpha *= C.anomaly.breatheMin + (1 - C.anomaly.breatheMin) * (.5 + .5 * Math.sin(phase));
          if (photoMix) {
            const lum = this.lum[i];
            scale *= C.photos.scale[0] + (C.photos.scale[1] - C.photos.scale[0]) * lum;
            alpha *= C.photos.opacity[0] + (C.photos.opacity[1] - C.photos.opacity[0]) * lum;
          }
          if (this.glitch && row >= this.glitch.from && row <= this.glitch.to) x += this.glitch.shift * cell;
          if (k > 0 && distance > .5) {
            x += dx / distance * C.cursor.push * k;
            y += dy / distance * C.cursor.push * k;
          }
        }
        this.scale[i] = scale;
        this.opacity[i] = alpha;
        this.rotation[i] = 0;
        this.blit(s.cross, x, y, 0, scale, alpha, half, dpr);
        continue;
      }

      const fadeIn = smooth(C.scroll.gridFade * (row / Math.max(1, rows - 1) * .8 + col / Math.max(1, cols - 1) * .2),
        C.scroll.gridFade * (row / Math.max(1, rows - 1) * .8 + col / Math.max(1, cols - 1) * .2) + .4, enter);
      const fadeOut = 1 - smooth(.65 * exitOrder(col, row, cols, rows), .65 * exitOrder(col, row, cols, rows) + .35, gridExit);
      const alpha = (C.baseline.opacity + (.8 - C.baseline.opacity) * k) * fadeIn * fadeOut;
      this.opacity[i] = alpha;
      if (alpha <= .002) continue;
      // Most marks sit almost still: squaring the noise keeps the ±6° extremes rare.
      const n = motion ? noise(col * .37, row * .37 + t) : 0;
      const rotation = (Math.sign(n) * n * n * C.baseline.wobbleDeg + 45 * k) * DEG;
      this.rotation[i] = rotation;
      this.scale[i] = 1;
      if (k < .99) this.blit(s.plus, x, y, rotation, 1, alpha * (1 - k), half, dpr);
      if (k > .01) this.blit(s.plusRed, x, y, rotation, 1, alpha * k, half, dpr);
    }
    ctx.globalAlpha = 1;
  }

  private blit(image: HTMLCanvasElement, x: number, y: number, rotation: number, scale: number, alpha: number, half: number, dpr: number) {
    const cos = Math.cos(rotation) * scale * dpr, sin = Math.sin(rotation) * scale * dpr;
    this.ctx.globalAlpha = alpha;
    this.ctx.setTransform(cos, sin, -sin, cos, x * dpr, y * dpr);
    this.ctx.drawImage(image, -half, -half, half * 2, half * 2);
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
    if (anomalyX.layout === this.layout) anomalyX.layout = undefined;
  }
}

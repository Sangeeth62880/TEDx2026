import { artwork } from "@/content/content";
import { hasActiveAnomaly } from "@/lib/motion";
import { HeroShader, heroPrograms, loadHeroImage, type GlitchFrame, type PlaneViewport } from "./HeroShader";
import { gpuDone, linkAhead } from "./programs";
import { breathe, atOnce, inSlices } from "@/lib/slices";

import { ScrollTrigger } from "gsap/ScrollTrigger";
import { nextFrame } from "@/lib/scroll";
import { getQuality, renderStats } from "@/lib/performance";
import { documentBox } from "@/lib/documentBox";
import { clampUnit } from "@/lib/baseline";
import { heroColor, hexToRgb } from "@/config/heroColor";
import { anomalyX, figureErosion, wordErosion } from "@/lib/anomalyX";
import { DustDirector, dustCapacity, dustPrograms, dustShapes } from "./DustDirector";
import { heroHead, HeroMaterials, materialPrograms } from "./HeroMaterials";
import { AttentionField, fieldPrograms } from "./AttentionField";
import { FieldPointer } from "./FieldPointer";

const sitePrograms = [...heroPrograms, ...materialPrograms, ...fieldPrograms, ...dustPrograms];
/** The artwork, decoded once for the whole visit. */
const artworkImages = new Map<string, Promise<HTMLImageElement>>();
function heroImage(url: string) {
  let image = artworkImages.get(url);
  if (!image) {
    artworkImages.set(url, image = loadHeroImage(url));
    image.catch(() => artworkImages.delete(url));
  }
  return image;
}

/** The hero's shader and textures while another page is open. The canvas and its context live in the root layout. */
const parked = new WeakMap<WebGL2RenderingContext, HeroShader>();
function park(gl: WebGL2RenderingContext, shader: HeroShader) {
  shader.beforeComposite = undefined;
  parked.set(gl, shader);
  gl.canvas.addEventListener("webglcontextlost", () => parked.delete(gl), { once: true });
}
function unpark(gl: WebGL2RenderingContext) {
  const shader = parked.get(gl);
  if (!shader) return;
  parked.delete(gl);
  shader.glitch = shader.arrivalMap = undefined;
  shader.reveal = shader.fade = 1;
  shader.dissolve = 0;
  shader.resetClock();
  return shader;
}

/** The hero shader's pointer input at rest. The site no longer feeds it the mouse. */
const idle = { x: 0.5, y: 0.5, hover: 0 };
const origin = 1000;
const stillSeconds = 2;
type RawGlitchStep = {
  duration: number;
  shiftY?: number;
  seed: number;
  dither?: number;
  slices: readonly (readonly [number, number, number, number])[];
};
type GlitchBurstStep = GlitchFrame & { until: number };

/** How far the figure tears, as a share of the distances in the tables below. */
const glitchStrength = .35;

function buildBurst(raw: readonly RawGlitchStep[]): readonly GlitchBurstStep[] {
  let until = 0;
  return raw.map(step => {
    until += step.duration;
    return {
      until,
      shiftY: (step.shiftY ?? 0) * glitchStrength,
      seed: step.seed,
      dither: step.dither,
      slices: step.slices.map(([y0, y1, shift, reveal]) => ({
        y0, y1, shift: shift * glitchStrength, reveal: 1 - (1 - reveal) * glitchStrength,
      })),
    };
  });
}

const figureGlitchBursts: readonly (readonly GlitchBurstStep[])[] = [
  buildBurst([
    { duration: 28, shiftY: .007, seed: 13, dither: 1, slices: [[0, .24, .028, .86], [.24, .35, -.078, .48], [.35, .52, .052, .32], [.52, .6, 0, 0], [.6, .78, -.046, .74], [.78, 1, .034, .58]] },
    { duration: 32, shiftY: -.009, seed: 37, dither: 1, slices: [[0, .19, -.042, .4], [.19, .31, .088, .9], [.31, .48, -.064, .24], [.48, .66, .036, .66], [.66, .73, -.092, .52], [.73, 1, -.022, .36]] },
    { duration: 48, shiftY: .004, seed: 71, dither: 1, slices: [[0, .34, -.058, .22], [.34, .46, 0, 0], [.46, .68, .072, .54], [.68, 1, -.048, .18]] },
    { duration: 22, shiftY: -.004, seed: 109, dither: .95, slices: [[0, .43, .008, .92], [.43, .51, -.098, .78], [.51, 1, .014, .88]] },
    { duration: 30, shiftY: .011, seed: 149, dither: 1, slices: [[0, .26, .046, .28], [.26, .42, -.084, .44], [.42, .62, 0, 0], [.62, .8, .062, .3], [.8, 1, -.038, .2]] },
  ]),
  buildBurst([
    { duration: 24, shiftY: -.008, seed: 19, dither: 1, slices: [[0, .29, -.034, .64], [.29, .41, .086, .46], [.41, .57, -.058, .82], [.57, .74, .044, .26], [.74, 1, -.028, .72]] },
    { duration: 44, shiftY: .005, seed: 53, dither: 1, slices: [[0, .18, .064, .34], [.18, .36, -.048, .18], [.36, .52, 0, 0], [.52, .69, .078, .62], [.69, 1, -.042, .3]] },
    { duration: 26, shiftY: -.003, seed: 89, dither: 1, slices: [[0, .45, -.016, .88], [.45, .54, .094, .56], [.54, .79, -.036, .42], [.79, 1, .022, .84]] },
    { duration: 32, shiftY: .01, seed: 127, dither: 1, slices: [[0, .33, .054, .24], [.33, .61, -.072, .38], [.61, 1, .048, .22]] },
  ]),
  buildBurst([
    { duration: 24, shiftY: .009, seed: 29, dither: 1, slices: [[0, .22, .042, .74], [.22, .38, -.088, .36], [.38, .49, .068, .88], [.49, .68, -.044, .22], [.68, 1, .032, .58]] },
    { duration: 28, shiftY: -.007, seed: 67, dither: 1, slices: [[0, .31, -.062, .28], [.31, .46, .048, .62], [.46, .63, 0, 0], [.63, .81, -.076, .42], [.81, 1, .026, .34]] },
    { duration: 46, shiftY: .004, seed: 103, dither: 1, slices: [[0, .48, -.038, .44], [.48, .56, .096, .76], [.56, 1, -.052, .26]] },
    { duration: 22, shiftY: -.009, seed: 149, dither: 1, slices: [[0, .36, 0, 0], [.36, .64, .064, .32], [.64, 1, -.044, .18]] },
  ]),
];
const figureGlitchDelay = () => 24000 + Math.random() * 10000;

type FrameOptions = { time: number; reveal?: number; dissolve?: number };

export class Experience {
  private readonly gl: WebGL2RenderingContext;
  private readonly maxSize: number;
  private lastVisualFrame = -Infinity;
  private documentIntro = false;
  onUnavailable?: () => void;
  private readonly reduced = matchMedia("(prefers-reduced-motion: reduce)");
  private readonly mobile = matchMedia("(max-width: 47.99rem)");
  private readonly touch = matchMedia("(hover: none) and (pointer: coarse)");
  private readonly resizeObserver = new ResizeObserver(() => this.measureLayout());
  private shader?: HeroShader;
  private materials?: HeroMaterials;
  private field?: AttentionField;
  private readonly fieldPointer = new FieldPointer();
  private fieldBootAt = -Infinity;
  private readonly heroFrame?: HTMLElement;
  entry = 1;
  private textures?: [HTMLImageElement, HTMLImageElement];
  private cancelFrame?: () => void;
  private layout = new Map<Element, ReturnType<typeof documentBox>>();
  private surface = { left: 0, top: 0, width: 1, height: 1 };
  private viewport: PlaneViewport = { x: 0, y: 0, width: 1, height: 1 };
  private cleared = false;
  private shown = true;
  private figureScale = 1;
  private gpuFence: WebGLSync | null = null;
  private lastY = NaN;
  private lastHandover = NaN;
  private clock = origin;
  private previousFrame?: number;
  private manual = false;
  /** Between the steps of the first mount, when a frame would show an unfinished hero. */
  private mounting = false;
  private disposed = false;
  private revealAmount = 1;
  private dissolveAmount = 0;
  private warmed = false;
  private nextFigureGlitch = Infinity;
  private figureGlitchCursor = 0;
  private figureGlitch?: { start: number; burst: number; release: () => void };

  private stopFigureGlitch = () => {
    this.figureGlitch?.release();
    this.figureGlitch = undefined;
    if (this.shader) this.shader.glitch = undefined;
    delete this.canvas.dataset.heroFigureGlitch;
  };

  private updateFigureGlitch(now: number) {
    if (!this.materials || this.introActive || this.reduced.matches || this.revealAmount < 1 || this.dissolveAmount > 0 || scrollY > 0) {
      this.stopFigureGlitch();
      if (this.introActive || this.dissolveAmount > 0 || scrollY > 0) this.nextFigureGlitch = Infinity;
      return;
    }
    if (this.figureGlitch) {
      const burst = figureGlitchBursts[this.figureGlitch.burst];
      if (now - this.figureGlitch.start >= burst[burst.length - 1].until) this.stopFigureGlitch();
    }
    if (this.nextFigureGlitch === Infinity) this.nextFigureGlitch = now + 12000 + Math.random() * 5000;
    if (this.figureGlitch || now < this.nextFigureGlitch) return;
    const release = this.materials.claimTimedAnomaly(now, this.stopFigureGlitch);
    if (!release) return;
    const burst = this.figureGlitchCursor % figureGlitchBursts.length;
    this.figureGlitchCursor = burst + 1 + Math.floor(Math.random() * (figureGlitchBursts.length - 1));
    this.nextFigureGlitch = now + figureGlitchDelay();
    this.figureGlitch = { start: now, burst, release };
  }


  constructor(private readonly canvas: HTMLCanvasElement, private readonly plane: HTMLElement, private readonly heading?: HTMLElement) {
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      powerPreference: "high-performance",
    });
    if (!gl) throw new Error("The hero requires WebGL 2.");
    this.gl = gl;
    this.heroFrame = heading?.closest("section") ?? undefined;
    this.maxSize = Math.min(3072, gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_VIEWPORT_DIMS)[0], gl.getParameter(gl.MAX_VIEWPORT_DIMS)[1]);
  }

  dust?: DustDirector;
  private logo?: HTMLImageElement;
  settleIntroClock() {
    this.clock = origin + stillSeconds * 1000;
    if (this.shader) {
      const viewport = this.measure();
      this.shader.resetClock();
      const ticks = Math.round(stillSeconds * 60);
      for (let tick = 0; tick < ticks; tick++) {
        this.shader.render(origin + tick * 1000 / 60, viewport, idle, false);
      }
    }
  }
  introActive = false;
  /** Whether this page has the About and Journey sections the dust travels through. */
  baseline = false;

  private updateBaseline() {
    if (!this.baseline || !this.dust || this.introActive || this.revealAmount < 1) return;
    const { build, exit: handover } = anomalyX.progress();
    // The X's dust has landed: Journey pulses its playhead (or first year). Runs here because the About field's
    // own ticker stops once its panel has scrolled away, well before the bar landing.
    if (this.lastHandover < .985 && handover >= .985 && !this.reduced.matches) window.dispatchEvent(new Event("journey:node-pulse"));
    this.lastHandover = handover;
    this.canvas.toggleAttribute("data-dust-transition", (build > 0 && build < 1) || (handover > 0 && handover < 1));
    this.dust.scrollBaseline(build, handover);
  }

  async start(intro = false, withDust = intro) {
    this.documentIntro = intro;
    this.entry = intro ? 0 : 1;
    this.fieldBootAt = intro ? Infinity : -Infinity;
    this.revealAmount = intro ? 0 : 1;
    const linked = this.heading ? linkAhead(this.gl, parked.has(this.gl) ? sitePrograms.slice(heroPrograms.length) : sitePrograms) : undefined;
    if (withDust) {
      const [portrait, depth, logo] = await Promise.all([
        heroImage(artwork.hero.portrait), heroImage(artwork.hero.depth), heroImage(artwork.logo.src),
      ]);
      this.textures = [portrait, depth];
      this.logo = logo;
    } else {
      this.textures = await Promise.all([
        heroImage(artwork.hero.portrait),
        heroImage(artwork.hero.depth),
      ]);
    }
    await linked;
    if (this.disposed) return;

    this.measureLayout();
    if (this.logo && !this.reduced.matches) {
      await inSlices(dustShapes(dustCapacity(), this.logo, ...this.textures, this.box(this.plane)));
      if (this.disposed) return;
    }
    this.mounting = true;
    await this.mountInSteps();
    this.mounting = false;
    if (this.disposed) return;
    if (this.gl.isContextLost()) this.unavailable();
    this.resizeObserver.observe(this.canvas);
    if (this.heading) this.fieldPointer.connect();
    this.resizeObserver.observe(this.plane);
    if (this.heading) this.resizeObserver.observe(this.heading);
    window.addEventListener("resize", this.measureLayout);
    ScrollTrigger.addEventListener("refresh", this.measureLayout);
    window.addEventListener("dust:wake", this.requestFrame);
    window.addEventListener("scroll", this.requestFrame, { passive: true });
    document.addEventListener("visibilitychange", this.onVisibility);
    this.reduced.addEventListener("change", this.onPreference);
    this.canvas.addEventListener("webglcontextlost", this.onContextLost);
    this.canvas.addEventListener("webglcontextrestored", this.restoreShader);
    this.requestFrame();
  }

  beginAttentionField(now: number) {
    this.fieldBootAt = now;
    this.requestFrame();
  }

  get reveal() { return this.revealAmount; }
  set reveal(value: number) {
    this.revealAmount = value;
    this.requestFrame();
  }

  get dissolve() { return this.dissolveAmount; }
  set dissolve(value: number) {
    this.dissolveAmount = value;
    this.requestFrame();
  }

  private mountShader = () => {
    if (!this.textures || this.gl.isContextLost()) return;
    this.createShader();
    this.createMaterials();
    this.canvas.dataset.heroReady = "true";
    this.onPreference();
  };

  /** `mountShader` for the first mount, where nothing is on screen yet and a long task would hold up the page. */
  private async mountInSteps() {
    if (this.gl.isContextLost()) return;
    this.createShader();
    await breathe();
    if (this.disposed || !this.shader) return;
    this.createMaterials();
    await breathe();
    if (this.disposed || !this.shader) return;
    this.canvas.dataset.heroReady = "true";
    this.createDust();
    if (this.wantsFigure) {
      const look = this.shader.drawLook(this.measure(), getQuality().heroScale, origin + stillSeconds * 1000, origin);
      await gpuDone(this.gl);
      if (this.disposed || !this.shader || !this.dust) {
        this.gl.deleteFramebuffer(look.fb);
        this.gl.deleteTexture(look.tex);
        return;
      }
      await inSlices(this.dust.prepareFigure(this.shader.readLook(look)));
      if (this.disposed || !this.shader) return;
    }
    this.mounting = false;
    this.resetClock();
  }

  private createShader() {
    this.shader = unpark(this.gl) ?? new HeroShader(this.gl, ...this.textures!);
    this.shader.beforeComposite = this.drawHeroForeground;
    // Set before the loader samples the figure, so its dust already carries the graded colours.
    if (this.heading) this.shader.grade = { ...heroColor, red: hexToRgb(heroColor.redValue) };
  }

  private createMaterials() {
    if (!this.heading) return;
    this.materials = new HeroMaterials(this.gl, this.heading, this.requestFrame);
    if (this.materials.variant === "field" && this.heroFrame) {
      this.field = new AttentionField(this.gl, this.materials.claimTimedAnomaly);
    }
  }

  private createDust() {
    if (this.reduced.matches || !this.logo || !this.textures || this.dust) return;
    this.dust = new DustDirector(this.gl, this.requestFrame, this.logo, ...this.textures, this.plane, this.box);
    this.dust.word = this.heading;
  }

  /** The loader turns its logo into this render of the figure. */
  private get wantsFigure() { return Boolean(this.dust) && this.documentIntro && this.revealAmount === 0; }

  private restoreShader = () => {
    try { this.mountShader(); }
    catch { this.unavailable(); }
  };

  private unavailable() {
    this.show(true);
    this.stopFigureGlitch();
    this.nextFigureGlitch = Infinity;
    this.field?.destroy();
    this.field = undefined;
    this.materials?.destroy();
    this.materials = undefined;
    this.shader?.destroy();
    this.shader = undefined;
    this.dust?.destroy();
    this.dust = undefined;
    delete this.canvas.dataset.heroReady;
    delete this.canvas.dataset.heroPainted;
    this.clear();
    this.stopFrame();
    this.onUnavailable?.();
  }

  private onContextLost = (event: Event) => {
    event.preventDefault();
    this.stopFigureGlitch();
    this.nextFigureGlitch = Infinity;
    this.gpuFence = null;
    delete this.canvas.dataset.heroReady;
    delete this.canvas.dataset.heroPainted;
    this.canvas.removeAttribute("data-dust-transition");
    this.field?.destroy();
    this.field = undefined;
    this.materials?.destroy();
    this.materials = undefined;
    this.shader = undefined;
    this.dust?.destroy();
    this.dust = undefined;
    this.stopFrame();
    this.onUnavailable?.();
  };

  private onPreference = () => {
    if (this.reduced.matches) {
      this.canvas.removeAttribute("data-dust-transition");
      this.dust?.destroy();
      this.dust = undefined;
    } else if (!this.dust) {
      this.createDust();
      if (this.wantsFigure && this.shader) {
        const look = this.shader.captureLook(this.measure(), getQuality().heroScale, origin + stillSeconds * 1000, origin);
        atOnce(this.dust!.prepareFigure(look));
      }
    }
    this.resetClock();
  };

  private resetClock() {
    this.shader?.resetClock();
    this.clock = origin;
    this.previousFrame = undefined;
    this.requestFrame();
  }

  private stopFrame() {
    this.cancelFrame?.();
    this.cancelFrame = undefined;
    this.previousFrame = undefined;
  }

  private onVisibility = () => {
    if (document.hidden) { this.stopFrame(); this.stopFigureGlitch(); this.nextFigureGlitch = Infinity; this.materials?.pause(); this.field?.pause(); }
    else this.requestFrame();
  };

  requestFrame = () => {
    if (!this.mounting && !this.cancelFrame && this.shader && !document.hidden && !this.manual) {
      this.cancelFrame = nextFrame(this.frame);
    }
  };

  private box = (element: HTMLElement) => {
    let tracked = this.layout.get(element);
    if (!tracked) {
      tracked = documentBox(element);
      this.layout.set(element, tracked);
    }
    return tracked.read();
  };

  private measureLayout = () => {
    this.surface = this.canvas.getBoundingClientRect();
    this.layout.forEach(value => value.measure());
    this.lastY = NaN;
    this.requestFrame();
  };

  private measure(): PlaneViewport {
    const rect = this.plane === this.canvas ? this.surface : this.box(this.plane);
    const surface = this.surface;
    const quality = getQuality();
    const actualDpr = window.devicePixelRatio || 1;
    const cap = this.maxSize / Math.max(surface.width, surface.height, 1);
    const touchHero = this.mobile.matches && !this.manual && this.touch.matches;
    const figureDpr = Math.min(actualDpr, touchHero ? .75 : this.mobile.matches && !this.manual ? 1.5 : 2,
      this.manual ? 2 : quality.dpr, cap);
    // Keep the approved portrait pass resolution. The text mask needs native
    // samples on touch screens even when the portrait renders at a lower tier.
    const dpr = touchHero && this.materials ? Math.min(actualDpr, Math.max(1, quality.dpr), cap) : figureDpr;
    this.figureScale = figureDpr / dpr;
    const width = Math.max(1, Math.floor(surface.width * dpr));
    const height = Math.max(1, Math.floor(surface.height * dpr));
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    renderStats.dpr = dpr;
    this.viewport.x = Math.round((rect.left - surface.left) * dpr);
    this.viewport.y = height - Math.round((rect.top + rect.height - surface.top) * dpr);
    this.viewport.width = Math.max(1, Math.floor(rect.width * dpr));
    this.viewport.height = Math.max(1, Math.floor(rect.height * dpr));
    return this.viewport;
  }

  /** An empty canvas still costs the compositor a full-screen layer on every frame of the rest of the page. */
  private show(shown: boolean) {
    if (shown === this.shown) return;
    this.shown = shown;
    this.canvas.style.visibility = shown ? "" : "hidden";
  }

  private clear() {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
    this.gl.clearColor(0, 0, 0, 0);
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);
  }

  private replay(seconds: number, viewport: PlaneViewport) {
    const shader = this.shader!;
    shader.resetClock();
    const ticks = Math.round(seconds * 60);
    for (let tick = 0; tick < ticks; tick++) {
      shader.render(origin + tick * 1000 / 60, viewport, idle, false);
    }
    shader.render(origin + ticks * 1000 / 60, viewport, idle);
  }

  private frame = (now: number) => {
    this.cancelFrame = undefined;
    const shader = this.shader;
    if (!shader || document.hidden) return;

    const quality = getQuality();
    const fps = quality.name === "LOW" ? 24 : quality.name === "MID" || this.touch.matches ? 30 : 60;
    if (this.gpuFence) {
      const status = this.gl.clientWaitSync(this.gpuFence, 0, 0);
      if (status === this.gl.TIMEOUT_EXPIRED) { this.requestFrame(); return; }
    }
    if (!this.introActive && fps < 60 && now - this.lastVisualFrame < 1000 / fps - 1) {
      this.requestFrame();
      return;
    }
    this.lastVisualFrame = now;
    const y = scrollY;
    const moving = y !== this.lastY;
    if (moving) {
      this.lastY = y;
      this.updateBaseline();
    }
    this.updateFigureGlitch(now);
    if (!this.introActive && !this.materials?.anomalyActive && !this.field?.pulseActive && !this.figureGlitch && !this.dust?.opacity && !this.dust?.hasBursts && hasActiveAnomaly() && shader.dissolve === figureErosion(this.dissolveAmount) && shader.fade === this.revealAmount) {
      this.previousFrame = undefined;
      this.requestFrame();
      return;
    }

    if (this.materials && this.heading) {
      this.materials.measure(this.box(this.heading));
    }
    const viewport = this.measure();
    const offscreen = viewport.y + viewport.height <= 0 || viewport.y >= this.canvas.height;
    // One invisible draw while the logo holds still compiles the figure's pipeline, so its fade-in cannot hitch.
    const warm = this.introActive && !this.warmed && this.revealAmount <= 0 && Boolean(this.dust);
    if (offscreen || (this.revealAmount <= 0 && !warm) || this.dissolveAmount >= 1) {
      this.previousFrame = undefined;
      this.materials?.pause();
      this.field?.pause();
      delete this.canvas.dataset.heroBackground;
      if (this.dust?.needsPaint) {
        this.show(true);
        this.clear();
        this.cleared = false;
        const drew = this.dust.draw(now);
        if (drew) this.trackSubmission();
        if ((drew && this.dust.animating) || this.introActive) this.requestFrame();
      } else {
        if (!this.cleared) this.clear();
        this.cleared = true;
        this.show(this.introActive);
        if (this.introActive) this.requestFrame();
      }
      return;
    }

    this.show(true);
    this.clear();
    this.cleared = false;
    if (!this.sizeShader(shader, viewport, quality.heroScale * this.figureScale)) return;
    let glitchIndex = -1;
    let glitchStep: GlitchBurstStep | undefined;
    if (this.figureGlitch) {
      const burst = figureGlitchBursts[this.figureGlitch.burst];
      const elapsed = Math.max(0, now - this.figureGlitch.start);
      glitchIndex = burst.findIndex(step => elapsed < step.until);
      if (glitchIndex < 0) glitchIndex = burst.length - 1;
      glitchStep = burst[glitchIndex];
    }
    if (glitchIndex >= 0) {
      this.canvas.dataset.heroFigureGlitch = String(glitchIndex);
    } else {
      delete this.canvas.dataset.heroFigureGlitch;
    }
    this.warmed = true;
    shader.arrivalMap = undefined;
    shader.reveal = 1;
    shader.fade = this.revealAmount;
    shader.dissolve = figureErosion(this.dissolveAmount);
    shader.glitch = this.reduced.matches || this.introActive ? undefined : glitchStep;
    shader.compositeUnderlay = Boolean(this.materials);
    this.drawHeroGround(now);

    if (this.reduced.matches) {
      this.replay(stillSeconds, viewport);
      this.canvas.dataset.heroPainted = "";
      return;
    }

    let passes = 3;
    const restingTouch = this.touch.matches && !this.introActive && !this.figureGlitch && this.dissolveAmount === 0 && this.clock > origin + 1100;
    if (this.previousFrame !== undefined && !restingTouch) this.clock += now - this.previousFrame;
    if (restingTouch && shader.drawRestingPortrait(viewport)) passes = 1;
    else shader.render(this.clock, viewport, idle);
    this.previousFrame = now;
    renderStats.calls += passes;
    renderStats.triangles += passes * 2;
    if (!this.canvas.hasAttribute("data-hero-painted")) this.canvas.dataset.heroPainted = "";
    this.dust?.draw(now);
    this.trackSubmission();
    const still = this.touch.matches && !this.introActive && this.dissolveAmount === 0 && this.clock > origin + 1100;
    if (!still || this.materials) this.requestFrame();
  };

  private drawHeroGround(now: number) {
    const materials = this.materials;
    if (!materials) return;
    const opacity = this.entry * (1 - clampUnit(this.dissolveAmount * 1.18));
    const still = this.reduced.matches;
    const page = this.heroFrame?.parentElement, bounds = page ? this.box(page) : this.surface;
    materials.drawGround(now, this.box(this.plane), this.surface, opacity, still, bounds.top + bounds.height);
    if (!still && this.dust && materials.variant !== "b" && materials.variant !== "off" && opacity > 0 && materials.glyphTexture) {
      this.dust.drawAmbient(now, opacity, materials.glyphTexture);
    }
  }

  private drawHeroForeground = (portrait: WebGLTexture, viewport: PlaneViewport) => {
    const now = this.lastVisualFrame;
    const materials = this.materials;
    if (!materials || !this.heading) return;
    const heading = this.box(this.heading);
    const still = this.reduced.matches;
    const frame = this.heroFrame && this.box(this.heroFrame);
    if (this.field && frame && this.baseline) {
      const plane = this.box(this.plane);
      const pointer = this.fieldPointer.sample(now);
      this.field.draw({
        now, bootAt: this.fieldBootAt, progress: this.dissolveAmount, entry: this.entry, still,
        intro: this.introActive, frame, surface: this.surface, plane, mobile: this.mobile.matches,
        lattice: anomalyX.gridBox() ?? frame, head: heroHead(plane),
        pointer, overFigure: this.fieldPointer.over(plane),
        opacity: heroColor.fieldOpacity, light: heroColor.fieldLight, portrait, viewport, word: materials.wordMask(heading, this.surface),
      });
    }
    materials.drawWord(now, heading, this.surface, this.entry, wordErosion(this.dissolveAmount), still,
      !this.introActive && scrollY === 0, this.dissolveAmount > 0 ? frame : undefined);
  };

  private sizeShader(shader: HeroShader, viewport: PlaneViewport, scale: number) {
    try {
      shader.resize(Math.max(1, Math.floor(viewport.width * scale)),
        Math.max(1, Math.floor(viewport.height * scale)));
      return true;
    } catch {
      this.unavailable();
      return false;
    }
  }

  private trackSubmission() {
    // Never wait for previous software or hardware GPU work on the main thread.
    if (this.gpuFence) this.gl.deleteSync(this.gpuFence);
    this.gpuFence = this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  }

  // On the shader-only route, audit drivers can sample exact reference ticks.
  capture({ time, reveal = 1, dissolve = 0 }: FrameOptions) {
    const shader = this.shader;
    if (!shader) throw new Error("The hero textures are still loading.");
    this.manual = true;
    this.stopFrame();
    const viewport = this.measure();
    shader.compositeUnderlay = false;
    shader.beforeComposite = undefined;
    shader.glitch = undefined;
    shader.resize(viewport.width, viewport.height);
    shader.reveal = reveal;
    shader.fade = 1;
    shader.dissolve = dissolve;
    this.clear();
    this.replay(time, viewport);
    return this.canvas.toDataURL("image/png");
  }

  destroy() {
    this.disposed = true;
    if (this.gpuFence) this.gl.deleteSync(this.gpuFence);
    this.fieldPointer.destroy();
    this.dust?.destroy();
    this.stopFrame();
    this.show(true);
    this.resizeObserver.disconnect();
    window.removeEventListener("resize", this.measureLayout);
    ScrollTrigger.removeEventListener("refresh", this.measureLayout);
    window.removeEventListener("dust:wake", this.requestFrame);
    this.stopFigureGlitch();
    window.removeEventListener("scroll", this.requestFrame);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.reduced.removeEventListener("change", this.onPreference);
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this.restoreShader);
    this.field?.destroy();
    this.field = undefined;
    this.materials?.destroy();
    this.materials = undefined;
    if (this.shader && this.heading && !this.gl.isContextLost()) park(this.gl, this.shader);
    else this.shader?.destroy();
    this.shader = undefined;
    delete this.canvas.dataset.heroReady;
    delete this.canvas.dataset.heroPainted;
  }
}

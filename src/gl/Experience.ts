import { artwork } from "@/content/content";
import { observer } from "@/lib/observer";
import { consumeReward, foundAboutAnomaly, rewardPending } from "@/lib/anomalyHunt";
import { claimAnomaly, hasActiveAnomaly, motionPriority } from "@/lib/motion";
import { HeroShader, loadHeroImage, type GlitchFrame, type PlaneViewport } from "./HeroShader";

import { ScrollTrigger } from "gsap/ScrollTrigger";
import { nextFrame } from "@/lib/scroll";
import { getQuality, renderStats } from "@/lib/performance";
import { subjectsTransition } from "@/lib/subjectsTransition";
import { documentBox } from "@/lib/documentBox";
import { baselineCollapse, clampUnit } from "@/lib/baseline";
import { finaleProgress } from "@/lib/finale";
import { DustDirector } from "./DustDirector";
import { heroHead, HeroMaterials } from "./HeroMaterials";
import { AttentionField } from "./AttentionField";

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

function buildBurst(raw: readonly RawGlitchStep[]): readonly GlitchBurstStep[] {
  let until = 0;
  return raw.map(step => {
    until += step.duration;
    return {
      until,
      shiftY: step.shiftY,
      seed: step.seed,
      dither: step.dither,
      slices: step.slices.map(([y0, y1, shift, reveal]) => ({ y0, y1, shift, reveal })),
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
    { duration: 92, seed: 181, slices: [] },
    { duration: 26, shiftY: -.006, seed: 223, dither: 1, slices: [[0, .3, .038, .36], [.3, .52, -.068, .2], [.52, .64, .082, .62], [.64, 1, -.026, .28]] },
    { duration: 38, shiftY: .003, seed: 263, dither: 1, slices: [[0, .44, 0, 0], [.44, .53, -.074, .42], [.53, 1, 0, 0]] },
    { duration: 28, shiftY: -.005, seed: 307, dither: 1, slices: [[0, .38, -.032, .78], [.38, .56, .056, .5], [.56, .72, -.024, .86], [.72, 1, .018, .64]] },
    { duration: 28, shiftY: 0, seed: 349, dither: .92, slices: [[0, .54, .012, .94], [.54, .63, -.044, .68], [.63, 1, -.008, .9]] },
  ]),
  buildBurst([
    { duration: 24, shiftY: -.008, seed: 19, dither: 1, slices: [[0, .29, -.034, .64], [.29, .41, .086, .46], [.41, .57, -.058, .82], [.57, .74, .044, .26], [.74, 1, -.028, .72]] },
    { duration: 44, shiftY: .005, seed: 53, dither: 1, slices: [[0, .18, .064, .34], [.18, .36, -.048, .18], [.36, .52, 0, 0], [.52, .69, .078, .62], [.69, 1, -.042, .3]] },
    { duration: 26, shiftY: -.003, seed: 89, dither: 1, slices: [[0, .45, -.016, .88], [.45, .54, .094, .56], [.54, .79, -.036, .42], [.79, 1, .022, .84]] },
    { duration: 32, shiftY: .01, seed: 127, dither: 1, slices: [[0, .33, .054, .24], [.33, .61, -.072, .38], [.61, 1, .048, .22]] },
    { duration: 94, seed: 167, slices: [] },
    { duration: 24, shiftY: -.005, seed: 211, dither: 1, slices: [[0, .28, -.052, .48], [.28, .44, 0, 0], [.44, .62, .068, .32], [.62, 1, -.036, .44]] },
    { duration: 34, shiftY: .002, seed: 251, dither: 1, slices: [[0, .38, 0, 0], [.38, .58, -.066, .52], [.58, .71, .042, .26], [.71, 1, 0, 0]] },
    { duration: 30, shiftY: 0, seed: 293, dither: .95, slices: [[0, .42, .024, .82], [.42, .56, -.048, .7], [.56, 1, .016, .9]] },
  ]),
  buildBurst([
    { duration: 24, shiftY: .009, seed: 29, dither: 1, slices: [[0, .22, .042, .74], [.22, .38, -.088, .36], [.38, .49, .068, .88], [.49, .68, -.044, .22], [.68, 1, .032, .58]] },
    { duration: 28, shiftY: -.007, seed: 67, dither: 1, slices: [[0, .31, -.062, .28], [.31, .46, .048, .62], [.46, .63, 0, 0], [.63, .81, -.076, .42], [.81, 1, .026, .34]] },
    { duration: 46, shiftY: .004, seed: 103, dither: 1, slices: [[0, .48, -.038, .44], [.48, .56, .096, .76], [.56, 1, -.052, .26]] },
    { duration: 22, shiftY: -.009, seed: 149, dither: 1, slices: [[0, .36, 0, 0], [.36, .64, .064, .32], [.64, 1, -.044, .18]] },
    { duration: 88, seed: 193, slices: [] },
    { duration: 26, shiftY: .005, seed: 239, dither: 1, slices: [[0, .25, -.036, .38], [.25, .49, .072, .58], [.49, .73, -.048, .24], [.73, 1, .022, .46]] },
    { duration: 32, shiftY: 0, seed: 277, dither: 1, slices: [[0, .4, 0, 0], [.4, .54, .054, .4], [.54, 1, 0, 0]] },
    { duration: 26, shiftY: -.004, seed: 317, dither: .94, slices: [[0, .52, -.018, .92], [.52, .65, .042, .74], [.65, 1, -.012, .88]] },
  ]),
];
const figureGlitchDelay = () => 9000 + Math.random() * 4500;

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
  private fieldBootAt = -Infinity;
  private readonly heroFrame?: HTMLElement;
  private letterEdges?: Float32Array;
  entry = 1;
  private textures?: [HTMLImageElement, HTMLImageElement];
  private cancelFrame?: () => void;
  private layout = new Map<Element, ReturnType<typeof documentBox>>();
  private surface = { left: 0, top: 0, width: 1, height: 1 };
  private viewport: PlaneViewport = { x: 0, y: 0, width: 1, height: 1 };
  private cleared = false;
  private figureScale = 1;
  private gpuFence: WebGLSync | null = null;
  private lastY = NaN;
  private lastGather?: string;
  private clock = origin;
  private previousFrame?: number;
  private lastInput = { ...idle };
  private manual = false;
  private disposed = false;
  private revealAmount = 1;
  private dissolveAmount = 0;
  private rewardUntil = 0;
  private releaseReward?: () => void;
  private nextFigureGlitch = Infinity;
  private figureGlitchCursor = 0;
  private figureGlitch?: { start: number; burst: number; release: () => void };

  private stopReward = () => {
    this.rewardUntil = 0;
    this.releaseReward?.();
    this.releaseReward = undefined;
  };

  private stopFigureGlitch = () => {
    this.figureGlitch?.release();
    this.figureGlitch = undefined;
    if (this.shader) this.shader.glitch = undefined;
    delete this.canvas.dataset.heroFigureGlitch;
    delete this.canvas.dataset.heroFigureDropout;
  };

  private updateFigureGlitch(now: number) {
    if (!this.materials || this.introActive || this.reduced.matches || this.releaseReward || this.revealAmount < 1 || this.dissolveAmount > 0 || scrollY > 0) {
      this.stopFigureGlitch();
      if (this.introActive || this.dissolveAmount > 0 || scrollY > 0) this.nextFigureGlitch = Infinity;
      return;
    }
    const raw = observer.getPointer();
    const plane = this.box(this.plane);
    const overFigure = raw.active && raw.type !== "touch" &&
      raw.x >= plane.left && raw.x <= plane.right && raw.y >= plane.top && raw.y <= plane.bottom;
    if (overFigure) {
      this.stopFigureGlitch();
      return;
    }
    if (this.figureGlitch) {
      const burst = figureGlitchBursts[this.figureGlitch.burst];
      if (now - this.figureGlitch.start >= burst[burst.length - 1].until) this.stopFigureGlitch();
    }
    if (this.nextFigureGlitch === Infinity) this.nextFigureGlitch = now + 5500 + Math.random() * 2500;
    if (this.figureGlitch || now < this.nextFigureGlitch) return;
    const release = this.materials.claimTimedAnomaly(now, this.stopFigureGlitch);
    if (!release) return;
    const burst = this.figureGlitchCursor % figureGlitchBursts.length;
    this.figureGlitchCursor = burst + 1 + Math.floor(Math.random() * (figureGlitchBursts.length - 1));
    this.nextFigureGlitch = now + figureGlitchDelay();
    this.figureGlitch = { start: now, burst, release };
  }

  private updateReward(now: number) {
    if (!this.heroFrame || this.introActive || this.reduced.matches) {
      this.stopReward();
      return;
    }
    const frame = this.box(this.heroFrame);
    const visible = Math.min(innerHeight, frame.bottom) - Math.max(0, frame.top);
    if (visible < Math.min(frame.height, innerHeight) / 2 || this.dissolveAmount >= 1) {
      this.stopReward();
      return;
    }
    if (this.releaseReward && now >= this.rewardUntil) this.stopReward();
    if (!this.releaseReward && rewardPending()) {
      this.releaseReward = claimAnomaly(motionPriority.hunt, this.stopReward);
      if (this.releaseReward) {
        this.rewardUntil = now + 3000;
        consumeReward();
      }
    }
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
  baseline?: { section: HTMLElement; field: HTMLElement; dock: HTMLElement; subjects: HTMLElement; archive: HTMLElement };

  finale?: { head: HTMLElement; tickets: HTMLElement; footer: HTMLElement; lattice: HTMLElement; border: HTMLElement };

  private updateBaseline() {
    if (!this.baseline || !this.dust || this.introActive || this.revealAmount < 1) return;
    if (this.finale) {
      const { head, tickets, footer, lattice, border } = this.finale;
      const measured = finaleProgress(this.box(tickets), this.box(footer), innerHeight);
      const gather = measured.gather > 0 ? Number(tickets.dataset.gather ?? measured.gather) : 0;
      const { restore } = measured;
      if (gather > 0) {
        this.canvas.toggleAttribute("data-dust-transition", gather < 1 || (restore > 0 && restore < 1));
        const hovering = tickets.dataset.ticketStatus === "open" && border.matches(":hover") && observer.getPointer().type !== "touch";
        this.dust.scrollFinale(gather, restore, head, tickets, lattice, hovering ? border : undefined);
        this.canvas.toggleAttribute("data-footer-field", restore > 0);
        return;
      }
      this.dust.leaveFinale();
      this.canvas.removeAttribute("data-footer-field");
    }
    const { section, field, dock, subjects, archive } = this.baseline;
    const collapse = baselineCollapse(this.box(section));
    const dockTop = collapse > 0 && this.box(subjects).top > 0 ? dock.getBoundingClientRect().top : -60;
    this.dust.configureBaseline(field, dock);
    const exit = subjectsTransition(this.box(subjects).top);
    this.canvas.toggleAttribute("data-dust-transition",
      (this.dissolveAmount > 0 && this.dissolveAmount < 1) || (collapse > 0 && collapse < 1) || (exit > 0 && exit < 1));
    if (exit > 0 && !this.reduced.matches) {
      this.dust.scrollArchive(subjects.hasAttribute("data-transition-interrupted") ? 1 : exit, archive);
      return;
    }
    this.dust.scrollBaseline(this.dissolveAmount, collapse, clampUnit((dockTop + 60) / 60));

  }

  async start(intro = false, withDust = intro) {
    this.documentIntro = intro;
    this.entry = intro ? 0 : 1;
    this.fieldBootAt = intro ? Infinity : -Infinity;
    this.revealAmount = intro ? 0 : 1;
    if (withDust) {
      const [portrait, depth, logo] = await Promise.all([
        loadHeroImage(artwork.hero.portrait), loadHeroImage(artwork.hero.depth), loadHeroImage(artwork.logo.src),
      ]);
      this.textures = [portrait, depth];
      this.logo = logo;
    } else {
      this.textures = await Promise.all([
        loadHeroImage(artwork.hero.portrait),
        loadHeroImage(artwork.hero.depth),
      ]);
    }
    if (this.disposed) return;

    this.measureLayout();
    this.mountShader();
    this.resizeObserver.observe(this.canvas);
    this.resizeObserver.observe(this.plane);
    if (this.heading) this.resizeObserver.observe(this.heading);
    window.addEventListener("resize", this.measureLayout);
    ScrollTrigger.addEventListener("refresh", this.measureLayout);
    window.addEventListener("dust:wake", this.requestFrame);
    window.addEventListener("pointermove", this.requestFrame, { passive: true });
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
    this.shader = new HeroShader(this.gl, ...this.textures);
    this.shader.beforeComposite = this.drawHeroForeground;
    if (this.heading) {
      this.materials = new HeroMaterials(this.gl, this.heading, this.requestFrame);
      if (this.materials.variant === "field" && this.heroFrame) {
        this.field = new AttentionField(this.gl, this.materials.claimTimedAnomaly);
      }
    }
    this.canvas.dataset.heroReady = "true";
    this.onPreference();
  };

  private restoreShader = () => {
    try { this.mountShader(); }
    catch { this.unavailable(); }
  };

  private unavailable() {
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
    this.canvas.removeAttribute("data-footer-field");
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
    this.canvas.removeAttribute("data-footer-field");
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
      this.canvas.removeAttribute("data-footer-field");
      this.dust?.destroy();
      this.dust = undefined;
    } else if (this.logo && this.textures && !this.dust) {
      this.dust = new DustDirector(this.gl, this.requestFrame, this.logo, ...this.textures, this.plane, this.box);
      if (this.letterEdges && this.heading) this.dust.seedHeroLetterDust(this.letterEdges, this.box(this.heading));
      if (this.documentIntro && this.revealAmount === 0 && this.shader) {
        const look = this.shader.captureLook(this.measure(), getQuality().heroScale, origin + stillSeconds * 1000, origin);
        this.dust.prepareFigure(look);
      }
    }
    this.shader?.resetClock();
    this.clock = origin;
    this.previousFrame = undefined;
    Object.assign(this.lastInput, idle);
    this.requestFrame();
  };

  private stopFrame() {
    this.cancelFrame?.();
    this.cancelFrame = undefined;
    this.previousFrame = undefined;
  }

  private onVisibility = () => {
    if (document.hidden) { this.stopFrame(); this.stopFigureGlitch(); this.nextFigureGlitch = Infinity; this.dust?.pause(); this.materials?.pause(); this.field?.pause(); }
    else this.requestFrame();
  };

  requestFrame = () => {
    if (!this.cancelFrame && this.shader && !document.hidden && !this.manual) {
      this.cancelFrame = nextFrame(this.frame);
    }
  };

  private readInput() {
    const pointer = observer.getPointer();
    if (pointer.active) {
      // Use the store's raw target because the reference applies two separate
      // momentum curves to it. The store's smoothed sample serves the DOM.
      this.lastInput.x = pointer.x / window.innerWidth;
      this.lastInput.y = 1 - pointer.y / window.innerHeight;
    }
    this.lastInput.hover = Number(pointer.active && pointer.type !== "touch");
    return this.lastInput;
  }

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

  private clear() {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
    this.gl.clearColor(0, 0, 0, 0);
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);
  }

  private replay(seconds: number, viewport: PlaneViewport, input: typeof idle) {
    const shader = this.shader!;
    shader.resetClock();
    const ticks = Math.round(seconds * 60);
    for (let tick = 0; tick < ticks; tick++) {
      shader.render(origin + tick * 1000 / 60, viewport, input, false);
    }
    shader.render(origin + ticks * 1000 / 60, viewport, input);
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
    // The finale can update after the scroll event has already painted.
    if (moving || this.finale?.tickets.dataset.gather !== this.lastGather) {
      this.lastY = y;
      this.lastGather = this.finale?.tickets.dataset.gather;
      this.updateBaseline();
    }
    this.updateReward(now);
    this.updateFigureGlitch(now);
    const resolveRadius = Number(Boolean(this.releaseReward));
    const rewardChanged = shader.resolveRadius !== resolveRadius;
    shader.resolveRadius = resolveRadius;
    if (rewardChanged) this.canvas.toggleAttribute("data-hunt-resolved", Boolean(resolveRadius));
    if (!rewardChanged && !this.releaseReward && !this.introActive && !this.materials?.anomalyActive && !this.field?.pulseActive && !this.figureGlitch && !this.dust?.opacity && !this.dust?.hasBursts && hasActiveAnomaly() && shader.dissolve === this.dissolveAmount && shader.reveal === this.revealAmount) {
      this.previousFrame = undefined;
      this.requestFrame();
      return;
    }

    if (this.materials && this.heading) {
      const heading = this.box(this.heading);
      const edges = this.materials.measure(heading);
      if (edges) {
        this.letterEdges = edges;
        this.dust?.seedHeroLetterDust(edges, heading);
        this.lastY = NaN;
      }
    }
    if (this.dust) this.dust.found = foundAboutAnomaly();
    const viewport = this.measure();
    const offscreen = viewport.y + viewport.height <= 0 || viewport.y >= this.canvas.height;
    if (offscreen || this.revealAmount <= 0 || this.dissolveAmount >= 1) {
      this.previousFrame = undefined;
      this.materials?.pause();
      this.field?.pause();
      delete this.canvas.dataset.heroBackground;
      if (this.dust?.needsPaint) {
        this.clear();
        this.cleared = false;
        const drew = this.dust.draw(now);
        if (drew) this.trackSubmission();
        if ((drew && this.dust.animating) || this.introActive) this.requestFrame();
      } else {
        if (!this.cleared) this.clear();
        this.cleared = true;
        if (this.introActive) this.requestFrame();
      }
      return;
    }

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
      this.canvas.toggleAttribute("data-hero-figure-dropout", Boolean(glitchStep && glitchStep.slices.length === 0));
    } else {
      delete this.canvas.dataset.heroFigureGlitch;
      delete this.canvas.dataset.heroFigureDropout;
    }
    shader.arrivalMap = undefined;
    shader.reveal = this.revealAmount;
    shader.dissolve = this.dissolveAmount;
    shader.glitch = this.reduced.matches || this.introActive ? undefined : glitchStep;
    shader.compositeUnderlay = Boolean(this.materials);
    this.drawHeroGround(now);

    if (this.reduced.matches) {
      this.replay(stillSeconds, viewport, idle);
      this.canvas.dataset.heroPainted = "";
      return;
    }

    let passes = 3;
    const restingTouch = this.touch.matches && !this.releaseReward && !rewardChanged && !this.introActive && !this.figureGlitch && this.dissolveAmount === 0 && this.clock > origin + 1100;
    if (this.previousFrame !== undefined && !restingTouch) this.clock += now - this.previousFrame;
    if (restingTouch && shader.drawRestingPortrait(viewport)) passes = 1;
    else shader.render(this.clock, viewport, this.introActive ? idle : this.readInput());
    this.previousFrame = now;
    renderStats.calls += passes;
    renderStats.triangles += passes * 2;
    if (!this.canvas.hasAttribute("data-hero-painted")) this.canvas.dataset.heroPainted = "";
    this.dust?.draw(now);
    this.trackSubmission();
    const still = this.touch.matches && !this.introActive && this.dissolveAmount === 0 && this.clock > origin + 1100;
    if (!still || this.materials || this.releaseReward) this.requestFrame();
  };

  private drawHeroGround(now: number) {
    const materials = this.materials;
    if (!materials) return;
    const raw = observer.getPointer();
    const smooth = observer.getSnapshot();
    const drift = { x: smooth.x - this.surface.left, y: smooth.y - this.surface.top, active: raw.active && raw.type !== "touch" };
    const opacity = this.entry * (1 - clampUnit(this.dissolveAmount * 1.18));
    const still = this.reduced.matches;
    materials.drawGround(now, this.box(this.plane), this.surface, drift, opacity, still);
    if (!still && this.dust && materials.variant !== "b" && materials.variant !== "off" && opacity > 0 && materials.glyphTexture) {
      this.dust.drawAmbient(now, opacity, materials.glyphTexture, drift);
    }
  }

  private drawHeroForeground = (portrait: WebGLTexture, viewport: PlaneViewport) => {
    const now = this.lastVisualFrame;
    const materials = this.materials;
    if (!materials || !this.heading) return;
    const heading = this.box(this.heading);
    const raw = observer.getPointer();
    const smooth = observer.getSnapshot();
    const pointer = { x: raw.x - this.surface.left, y: raw.y - this.surface.top, active: raw.active && raw.type !== "touch" };
    const still = this.reduced.matches;
    const frame = this.heroFrame && this.box(this.heroFrame);
    if (this.field && frame && this.baseline) {
      const plane = this.box(this.plane);
      const overFigure = raw.active && raw.x >= plane.left && raw.x <= plane.right && raw.y >= plane.top && raw.y <= plane.bottom;
      this.field.draw({
        now, bootAt: this.fieldBootAt, progress: this.dissolveAmount, entry: this.entry, still,
        intro: this.introActive, frame, surface: this.surface, plane, mobile: this.mobile.matches,
        lattice: this.box(this.baseline.field), head: heroHead(plane), pointer: { x: smooth.x, y: smooth.y, active: raw.active },
        overFigure, portrait, viewport, word: materials.wordMask(heading, this.surface),
      });
    }
    materials.drawWord(now, heading, this.surface, pointer, this.entry, this.dissolveAmount, still,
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
    shader.dissolve = dissolve;
    this.clear();
    this.replay(time, viewport, this.readInput());
    return this.canvas.toDataURL("image/png");
  }

  destroy() {
    this.disposed = true;
    if (this.gpuFence) this.gl.deleteSync(this.gpuFence);
    this.dust?.destroy();
    this.stopFrame();
    this.resizeObserver.disconnect();
    window.removeEventListener("resize", this.measureLayout);
    ScrollTrigger.removeEventListener("refresh", this.measureLayout);
    window.removeEventListener("dust:wake", this.requestFrame);
    this.stopReward();
    this.stopFigureGlitch();
    window.removeEventListener("pointermove", this.requestFrame);
    window.removeEventListener("scroll", this.requestFrame);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.reduced.removeEventListener("change", this.onPreference);
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this.restoreShader);
    this.field?.destroy();
    this.field = undefined;
    this.materials?.destroy();
    this.materials = undefined;
    this.shader?.destroy();
    this.shader = undefined;
    delete this.canvas.dataset.heroReady;
    delete this.canvas.dataset.heroPainted;
    this.canvas.removeAttribute("data-footer-field");
  }
}

import { artwork } from "@/content/content";
import { observer } from "@/lib/observer";
import { hasActiveAnomaly } from "@/lib/motion";
import { HeroShader, loadHeroImage, type PlaneViewport } from "./HeroShader";

import { ScrollTrigger } from "gsap/ScrollTrigger";
import { nextFrame } from "@/lib/scroll";
import { getQuality, renderStats } from "@/lib/performance";
import { subjectsTransition } from "@/lib/subjectsTransition";
import { documentBox } from "@/lib/documentBox";
import { baselineCollapse, clampUnit } from "@/lib/baseline";
import { finaleProgress } from "@/lib/finale";
import { DustDirector } from "./DustDirector";

const idle = { x: 0.5, y: 0.5, hover: 0 };
const origin = 1000;
const stillSeconds = 2;

type FrameOptions = { time: number; reveal?: number; dissolve?: number };

export class Experience {
  private readonly gl: WebGL2RenderingContext;
  private readonly maxSize: number;
  private lastVisualFrame = -Infinity;
  private introPrepared = false;
  onUnavailable?: () => void;
  private readonly reduced = matchMedia("(prefers-reduced-motion: reduce)");
  private readonly mobile = matchMedia("(max-width: 47.99rem)");
  private readonly touch = matchMedia("(hover: none) and (pointer: coarse)");
  private readonly resizeObserver = new ResizeObserver(() => this.measureLayout());
  private shader?: HeroShader;
  private textures?: [HTMLImageElement, HTMLImageElement];
  private cancelFrame?: () => void;
  private layout = new Map<Element, ReturnType<typeof documentBox>>();
  private surface = { left: 0, top: 0, width: 1, height: 1 };
  private viewport: PlaneViewport = { x: 0, y: 0, width: 1, height: 1 };
  private cleared = false;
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

  constructor(private readonly canvas: HTMLCanvasElement, private readonly plane: HTMLElement) {
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      powerPreference: "high-performance",
    });
    if (!gl) throw new Error("The hero requires WebGL 2.");
    this.gl = gl;
    this.maxSize = Math.min(3072, gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_VIEWPORT_DIMS)[0], gl.getParameter(gl.MAX_VIEWPORT_DIMS)[1]);
  }

  dust?: DustDirector;
  private logo?: HTMLImageElement;
  settleIntroClock() {
    this.clock = origin + stillSeconds * 1000;
  }
  introActive = false;
  baseline?: { section: HTMLElement; field: HTMLElement; dock: HTMLElement; subjects: HTMLElement; archive: HTMLElement };

  finale?: { tickets: HTMLElement; footer: HTMLElement; lattice: HTMLElement; border: HTMLElement };

  private updateBaseline() {
    if (!this.baseline || !this.dust || this.introActive || this.revealAmount < 1) return;
    if (this.finale) {
      const { tickets, footer, lattice, border } = this.finale;
      const measured = finaleProgress(this.box(tickets), this.box(footer), innerHeight);
      const gather = measured.gather > 0 ? Number(tickets.dataset.gather ?? measured.gather) : 0;
      const { restore } = measured;
      if (gather > 0) {
        this.canvas.toggleAttribute("data-dust-transition", gather < 1 || (restore > 0 && restore < 1));
        const hovering = tickets.dataset.ticketStatus === "open" && border.matches(":hover") && observer.getPointer().type !== "touch";
        this.dust.scrollFinale(gather, restore, tickets, lattice, hovering ? border : undefined);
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

  async start(intro = false, loaded = () => { }, withDust = intro) {
    this.revealAmount = intro ? 0 : 1;
    const track = async (url: string) => {
      const image = await loadHeroImage(url);
      loaded();
      return image;
    };
    if (withDust) {
      const [portrait, depth, logo] = await Promise.all([
        track(artwork.hero.portrait), track(artwork.hero.depth), track(artwork.logo.src),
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
    this.introPrepared = false;
    this.canvas.dataset.heroReady = "true";
    this.onPreference();
  };

  private restoreShader = () => {
    try { this.mountShader(); }
    catch { this.unavailable(); }
  };

  private unavailable() {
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
    this.gpuFence = null;
    delete this.canvas.dataset.heroReady;
    delete this.canvas.dataset.heroPainted;
    this.canvas.removeAttribute("data-footer-field");
    this.canvas.removeAttribute("data-dust-transition");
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
    if (document.hidden) { this.stopFrame(); this.dust?.pause(); }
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
    const dpr = Math.min(window.devicePixelRatio || 1, this.mobile.matches && !this.manual ? (this.touch.matches ? .75 : 1.5) : 2,
      this.manual ? 2 : quality.dpr, this.maxSize / Math.max(surface.width, surface.height, 1));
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
    // A scanline may resume the finale at a fixed scroll position.
    if (moving || this.finale?.tickets.dataset.gather !== this.lastGather) {
      this.lastY = y;
      this.lastGather = this.finale?.tickets.dataset.gather;
      this.updateBaseline();
    }
    if (!this.introActive && !this.dust?.opacity && !this.dust?.hasBursts && hasActiveAnomaly() && shader.dissolve === this.dissolveAmount && shader.reveal === this.revealAmount) {
      this.previousFrame = undefined;
      this.requestFrame();
      return;
    }

    if (this.dust) this.dust.found = document.documentElement.dataset.anomalyFound === "true";
    const viewport = this.measure();
    const offscreen = viewport.y + viewport.height <= 0 || viewport.y >= this.canvas.height;
    if (this.introActive && !offscreen && this.revealAmount === 0 && !this.introPrepared && !this.reduced.matches) {
      // Prime all three passes while the speckle threshold still hides the hero.
      this.introPrepared = true;
      this.clear();
      if (!this.sizeShader(shader, viewport, quality.heroScale)) return;
      shader.reveal = 0;
      shader.render(this.clock, viewport, idle);
      shader.resetClock();
      this.trackSubmission();
    }
    if (offscreen || this.revealAmount <= 0 || this.dissolveAmount >= 1) {
      this.previousFrame = undefined;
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
    if (!this.sizeShader(shader, viewport, quality.heroScale)) return;
    shader.reveal = this.revealAmount;
    shader.dissolve = this.dissolveAmount;

    if (this.reduced.matches) {
      this.replay(stillSeconds, viewport, idle);
      this.canvas.dataset.heroPainted = "";
      return;
    }

    if (this.previousFrame !== undefined) this.clock += now - this.previousFrame;
    this.previousFrame = now;
    shader.render(this.clock, viewport, this.readInput());
    renderStats.calls += 3;
    renderStats.triangles += 6;
    if (!this.canvas.hasAttribute("data-hero-painted")) this.canvas.dataset.heroPainted = "";
    this.dust?.draw(now);
    this.trackSubmission();
    const still = this.touch.matches && !this.introActive && this.dissolveAmount === 0 && this.clock > origin + 1100;
    if (!still) this.requestFrame();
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
    window.removeEventListener("pointermove", this.requestFrame);
    window.removeEventListener("scroll", this.requestFrame);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.reduced.removeEventListener("change", this.onPreference);
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this.restoreShader);
    this.shader?.destroy();
    this.shader = undefined;
    delete this.canvas.dataset.heroReady;
    delete this.canvas.dataset.heroPainted;
    this.canvas.removeAttribute("data-footer-field");
  }
}

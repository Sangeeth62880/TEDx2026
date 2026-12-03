import { artwork } from "@/content/content";
import { observer } from "@/lib/observer";
import { hasActiveAnomaly } from "@/lib/motion";
import { HeroShader, loadHeroImage, type PlaneViewport } from "./HeroShader";

import { subjectsTransition } from "@/lib/subjectsTransition";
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
  onUnavailable?: () => void;
  private readonly reduced = matchMedia("(prefers-reduced-motion: reduce)");
  private readonly mobile = matchMedia("(max-width: 47.99rem)");
  private readonly touch = matchMedia("(hover: none) and (pointer: coarse)");
  private readonly resizeObserver = new ResizeObserver(() => this.requestFrame());
  private shader?: HeroShader;
  private textures?: [HTMLImageElement, HTMLImageElement];
  private frameId = 0;
  private clock = origin;
  private previousFrame?: number;
  private lastInput = idle;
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
  beforeFrame?: (now: number) => void;
  baseline?: { section: HTMLElement; field: HTMLElement; dock: HTMLElement; subjects: HTMLElement; archive: HTMLElement };

  finale?: { tickets: HTMLElement; footer: HTMLElement; lattice: HTMLElement; border: HTMLElement };

  private updateBaseline() {
    if (!this.baseline || !this.dust || this.beforeFrame || this.revealAmount < 1) return;
    if (this.finale) {
      const { tickets, footer, lattice, border } = this.finale;
      const measured = finaleProgress(tickets.getBoundingClientRect(), footer.getBoundingClientRect(), innerHeight);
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
    const collapse = baselineCollapse(section.getBoundingClientRect());
    const dockTop = dock.getBoundingClientRect().top;
    this.dust.configureBaseline(field, dock);
    const exit = subjectsTransition(subjects);
    this.canvas.toggleAttribute("data-dust-transition",
      (this.dissolveAmount > 0 && this.dissolveAmount < 1) || (collapse > 0 && collapse < 1) || (exit > 0 && exit < 1));
    if (exit > 0 && !this.reduced.matches) {
      this.dust.scrollArchive(subjects.hasAttribute("data-transition-interrupted") ? 1 : exit, archive);
      return;
    }
    this.dust.scrollBaseline(this.dissolveAmount, collapse, clampUnit((dockTop + 60) / 60));
    if (hasActiveAnomaly()) this.dust.drift = 0;
    this.dust.found = document.documentElement.dataset.anomalyFound === "true";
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

    this.mountShader();
    this.resizeObserver.observe(this.canvas);
    this.resizeObserver.observe(this.plane);
    window.addEventListener("resize", this.requestFrame);
    window.addEventListener("dust:wake", this.requestFrame);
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
      this.dust = new DustDirector(this.gl, this.requestFrame, this.logo, ...this.textures, this.plane);
    }
    this.shader?.resetClock();
    this.clock = origin;
    this.previousFrame = undefined;
    this.lastInput = idle;
    this.requestFrame();
  };

  private stopFrame() {
    cancelAnimationFrame(this.frameId);
    this.frameId = 0;
    this.previousFrame = undefined;
  }

  private onVisibility = () => {
    if (document.hidden) { this.stopFrame(); this.dust?.pause(); }
    else this.requestFrame();
  };

  requestFrame = () => {
    if (!this.frameId && this.shader && !document.hidden && !this.manual) {
      this.frameId = requestAnimationFrame(this.frame);
    }
  };

  private readInput() {
    const pointer = observer.getPointer();
    if (pointer.active) {
      // Use the store's raw target because the reference applies two separate
      // momentum curves to it. The store's smoothed sample serves the DOM.
      this.lastInput = {
        x: pointer.x / window.innerWidth,
        y: 1 - pointer.y / window.innerHeight,
        hover: pointer.type === "touch" ? 0 : 1,
      };
    }
    return pointer.active ? this.lastInput : { ...this.lastInput, hover: 0 };
  }

  private measure(): PlaneViewport {
    const rect = this.plane.getBoundingClientRect();
    const surface = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, this.mobile.matches && !this.manual ? (this.touch.matches ? .75 : 1.5) : 2,
      this.maxSize / Math.max(surface.width, surface.height, 1));
    const width = Math.max(1, Math.floor(surface.width * dpr));
    const height = Math.max(1, Math.floor(surface.height * dpr));
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    return {
      x: Math.round((rect.left - surface.left) * dpr),
      y: height - Math.round((rect.bottom - surface.top) * dpr),
      width: Math.max(1, Math.floor(rect.width * dpr)),
      height: Math.max(1, Math.floor(rect.height * dpr)),
    };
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
    this.frameId = 0;
    const shader = this.shader;
    if (!shader || document.hidden) return;

    if (this.touch.matches && now - this.lastVisualFrame < 1000 / 30) {
      this.requestFrame();
      return;
    }
    this.lastVisualFrame = now;
    this.beforeFrame?.(now);
    this.updateBaseline();
    if (!this.beforeFrame && !this.dust?.opacity && !this.dust?.hasBursts && hasActiveAnomaly() && shader.dissolve === this.dissolveAmount && shader.reveal === this.revealAmount) {
      this.previousFrame = undefined;
      this.requestFrame();
      return;
    }

    const viewport = this.measure();
    this.clear();
    if (viewport.y + viewport.height <= 0 || viewport.y >= this.canvas.height ||
      this.revealAmount <= 0 || this.dissolveAmount >= 1) {
      this.previousFrame = undefined;
      if (this.dust?.draw(now) || this.beforeFrame) this.requestFrame();
      return;
    }

    try { shader.resize(viewport.width, viewport.height); }
    catch { this.unavailable(); return; }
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
    this.canvas.dataset.heroPainted = "";
    this.dust?.draw(now);
    const still = this.touch.matches && !this.beforeFrame && this.dissolveAmount === 0 && this.clock > origin + 1100;
    if (!still) this.requestFrame();
  };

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
    this.dust?.destroy();
    this.stopFrame();
    this.resizeObserver.disconnect();
    window.removeEventListener("resize", this.requestFrame);
    window.removeEventListener("dust:wake", this.requestFrame);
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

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
import { heroHead, HeroMaterials } from "./HeroMaterials";
import { DustImagePass, trackDustRect } from "./DustImage";
import { AttentionField } from "./AttentionField";

const idle = { x: 0.5, y: 0.5, hover: 0 };
const origin = 1000;
const stillSeconds = 2;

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
  private images?: DustImagePass;
  private baselineField?: ReturnType<typeof trackDustRect>;
  private plates: { node: HTMLElement; geometry: ReturnType<typeof trackDustRect> }[] = [];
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
    window.addEventListener("pointerout", this.requestFrame, { passive: true });
    window.addEventListener("blur", this.requestFrame);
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
        this.field = new AttentionField(this.gl, this.heroFrame, this.materials.claimTimedAnomaly);
      }
    }
    if (this.heading) {
      if (this.baseline) {
        this.baselineField = trackDustRect(this.baseline.field);
        this.plates = [...this.baseline.field.querySelectorAll<HTMLElement>("[data-about-plate]")].map(node => ({ node, geometry: trackDustRect(node) }));
      }
      try { this.images = new DustImagePass(this.gl, this.canvas, this.requestFrame); }
      catch (error) { console.error(error); }
    }
    this.canvas.dataset.heroReady = "true";
    this.onPreference();
  };

  private restoreShader = () => {
    try { this.mountShader(); }
    catch { this.unavailable(); }
  };

  private unavailable() {
    this.images?.destroy();
    this.images = undefined;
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
    this.gpuFence = null;
    delete this.canvas.dataset.heroReady;
    delete this.canvas.dataset.heroPainted;
    this.canvas.removeAttribute("data-footer-field");
    this.canvas.removeAttribute("data-dust-transition");
    this.images?.destroy();
    this.images = undefined;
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
    if (document.hidden) { this.stopFrame(); this.dust?.pause(); this.materials?.pause(); this.field?.pause(); }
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
    if (this.baselineField && element === this.baseline?.field) return this.baselineField.read().box;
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
    this.baselineField?.measure();
    this.plates.forEach(({ geometry }) => geometry.measure());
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
    // A scanline may resume the finale at a fixed scroll position.
    if (moving || this.finale?.tickets.dataset.gather !== this.lastGather) {
      this.lastY = y;
      this.lastGather = this.finale?.tickets.dataset.gather;
      this.updateBaseline();
    }
    if (!this.images?.hasVisibleImages && !this.introActive && !this.materials?.anomalyActive && !this.field?.seamActive && !this.dust?.opacity && !this.dust?.hasBursts && hasActiveAnomaly() && shader.dissolve === this.dissolveAmount && shader.reveal === this.revealAmount) {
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
    if (this.dust) {
      this.dust.found = document.documentElement.dataset.anomalyFound === "true";
      const plate = this.plates.find(({ geometry }) => geometry.read().box.width > 0);
      this.dust.targetPlate(plate?.geometry.read().box, plate?.node.hasAttribute("data-plate-travel") ? Number(plate.node.dataset.plateProgress) : 0);
    }
    const viewport = this.measure();
    const offscreen = viewport.y + viewport.height <= 0 || viewport.y >= this.canvas.height;
    if (offscreen || this.revealAmount <= 0 || this.dissolveAmount >= 1) {
      this.previousFrame = undefined;
      this.materials?.pause();
      this.field?.pause();
      delete this.canvas.dataset.heroBackground;
      if (this.dust?.needsPaint || this.images) {
        this.clear();
        this.cleared = false;
        const modal = Boolean(document.querySelector("dialog:modal"));
        let media = !this.introActive && this.images?.draw(now, this.surface);
        const drew = !modal && this.dust?.draw(now);
        if (this.introActive) media = this.images?.draw(now, this.surface);
        if (drew || media) this.trackSubmission();
        if ((drew && this.dust?.animating) || this.introActive) this.requestFrame();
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
    shader.arrivalMap = this.introActive ? this.dust?.arrivalMap : undefined;
    shader.reveal = this.revealAmount;
    shader.dissolve = this.dissolveAmount;
    shader.compositeUnderlay = Boolean(this.materials);
    this.drawHeroGround(now);

    if (this.reduced.matches) {
      this.replay(stillSeconds, viewport, idle);
      this.canvas.dataset.heroPainted = "";
      this.images?.draw(now, this.surface);
      return;
    }

    let passes = 3;
    if (shader.arrivalMap) {
      this.replay(stillSeconds, viewport, idle);
    } else {
      const restingTouch = this.touch.matches && !this.introActive && this.dissolveAmount === 0 && this.clock > origin + 1100;
      if (this.previousFrame !== undefined && !restingTouch) this.clock += now - this.previousFrame;
      if (restingTouch && shader.drawRestingPortrait(viewport)) passes = 1;
      else shader.render(this.clock, viewport, this.readInput());
    }
    this.previousFrame = now;
    renderStats.calls += passes;
    renderStats.triangles += passes * 2;
    if (!this.canvas.hasAttribute("data-hero-painted")) this.canvas.dataset.heroPainted = "";
    if (!this.introActive) this.images?.draw(now, this.surface);
    this.dust?.draw(now);
    if (this.introActive) this.images?.draw(now, this.surface);
    this.trackSubmission();
    const still = this.touch.matches && !this.introActive && this.dissolveAmount === 0 && this.clock > origin + 1100;
    if (!still || this.materials) this.requestFrame();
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
    window.removeEventListener("pointerout", this.requestFrame);
    window.removeEventListener("blur", this.requestFrame);
    window.removeEventListener("scroll", this.requestFrame);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.reduced.removeEventListener("change", this.onPreference);
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this.restoreShader);
    this.images?.destroy();
    this.images = undefined;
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

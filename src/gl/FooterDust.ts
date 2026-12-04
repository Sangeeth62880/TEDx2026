import { canHoverWithMotion, claimAnomaly, motionPriority, prefersReducedMotion } from "@/lib/motion";
import { DustDirector } from "./DustDirector";

const duration = 1200;
const hoverDuration = 340;
const riseDuration = 800;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

export class FooterDust {
  private readonly image: HTMLImageElement;
  private readonly intersection: IntersectionObserver;
  private director?: DustDirector;
  private visible = false;
  private disposed = false;
  private assembled = false;
  private start?: number;
  private lens?: { x: number; y: number; at: number };
  private riseAt?: number;
  private release?: () => void;
  private stop: () => void = () => {};

  constructor(private readonly gl: WebGL2RenderingContext, private readonly mark: HTMLElement,
    private readonly wake: () => void, private readonly standalone = false) {
    this.image = mark.querySelector("img")!;
    this.intersection = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.wake();
    }, { threshold: .35 });
    this.intersection.observe(mark);
    mark.addEventListener("pointermove", this.move);
    mark.addEventListener("pointerleave", this.leave);
    window.addEventListener("route:revealed", this.wake);
    if (standalone) window.addEventListener("dust:rise", this.rise);
    void this.image.decode().then(() => { if (!this.disposed) this.wake(); }, () => {});
  }

  private particles() {
    if (this.director) return this.director;
    if (!this.image.complete || !this.image.naturalWidth || this.gl.isContextLost()) return;
    try {
      const director = new DustDirector(this.gl, this.wake, this.image);
      director.configureWordmark(this.mark);
      this.director = director;
      return director;
    } catch {
      this.assembled = true;
    }
  }

  private finish = () => {
    this.start = undefined;
    this.lens = undefined;
    this.riseAt = undefined;
    if (this.director) this.director.wordmarkLens = 0;
    this.mark.removeAttribute("data-wordmark-dust");
    if (this.standalone) (this.gl.canvas as HTMLCanvasElement).removeAttribute("data-footer-rising");
    this.mark.style.removeProperty("--lens");
    this.mark.style.removeProperty("--logo-alpha");
    this.release?.();
    this.release = undefined;
  };

  private move = (event: PointerEvent) => {
    if (!this.assembled || this.start !== undefined || this.riseAt !== undefined || !this.director ||
      event.pointerType === "touch" || !canHoverWithMotion()) return;
    if (!this.lens) {
      this.release = claimAnomaly(motionPriority.reveal, this.finish);
      if (!this.release) return;
      this.director.scrub("wordmark", "wordmark", () => 1, "edge");
    }
    this.lens = { x: event.clientX, y: event.clientY, at: performance.now() };
    this.wake();
  };

  private leave = () => {
    if (this.lens) this.finish();
    this.wake();
  };

  private rise = () => {
    const field = document.getElementById("footer-lattice");
    if (!field || prefersReducedMotion()) return;
    this.finish();
    const director = this.particles();
    if (!director) return;
    this.release = claimAnomaly(motionPriority.interaction, this.finish);
    if (!this.release) return;
    this.riseAt = performance.now();
    (this.gl.canvas as HTMLCanvasElement).setAttribute("data-footer-rising", "");
    director.configureFooterRise(field);
    this.wake();
  };

  draw(now: number) {
    if (this.disposed || prefersReducedMotion() || this.gl.isContextLost()) {
      this.finish();
      return false;
    }
    if (this.riseAt !== undefined) {
      if (now - this.riseAt >= riseDuration) { this.finish(); return false; }
      this.director!.logoColor = 0;
      this.director!.draw(now);
      return true;
    }
    if (!this.visible) {
      this.finish();
      return false;
    }
    if (this.mark.getBoundingClientRect().top > innerHeight * .68 && this.start === undefined && !this.lens) return false;
    if (!this.assembled) {
      if (document.documentElement.hasAttribute("data-route-changing")) return false;
      const director = this.particles();
      if (!director) return false;
      this.release = claimAnomaly(motionPriority.reveal, this.finish);
      if (!this.release) return false;
      this.assembled = true;
      this.start = now;
      director.scrub("wordmarkCloud", "wordmark", () => 1 - (1 - this.progress) ** 2, "edge");
    }
    const director = this.director;
    if (!director) return false;
    director.logoColor = 1;
    director.amplitude = 24;
    if (this.start !== undefined) {
      this.progress = clamp((now - this.start) / duration);
      this.mark.dataset.assembly = this.progress.toFixed(3);
      if (this.progress === 1) { this.finish(); return false; }
      this.mark.dataset.wordmarkDust = "assembly";
      this.mark.style.setProperty("--logo-alpha", String(clamp((this.progress - .9) * 10)));
      director.opacity = (.47 + .53 * clamp(this.progress / .42)) * (1 - clamp((this.progress - .9) * 10));
    } else if (this.lens) {
      const strength = 1 - clamp((now - this.lens.at) / hoverDuration);
      if (strength <= 0) { this.finish(); return false; }
      const rect = this.mark.getBoundingClientRect();
      this.mark.dataset.wordmarkDust = "pointer";
      this.mark.style.setProperty("--lens", String(strength));
      this.mark.style.setProperty("--pointer-x", `${this.lens.x - rect.left}px`);
      this.mark.style.setProperty("--pointer-y", `${this.lens.y - rect.top}px`);
      director.wordmarkLens = strength;
      director.opacity = .92;
    } else {
      return false;
    }
    director.draw(now);
    return true;
  }

  private progress = 0;

  mountStandalone(canvas: HTMLCanvasElement) {
    let frame = 0;
    const draw = (now: number) => {
      frame = 0;
      if (document.hidden) return;
      const ratio = Math.min(devicePixelRatio, 1.5);
      const w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      this.gl.clearColor(0, 0, 0, 0);
      this.gl.clear(this.gl.COLOR_BUFFER_BIT);
      if (this.draw(now)) schedule();
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(draw); };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    document.addEventListener("visibilitychange", schedule);
    const lost = (event: Event) => {
      event.preventDefault();
      this.finish();
      this.director?.destroy();
      this.director = undefined;
    };
    canvas.addEventListener("webglcontextlost", lost);
    this.stop = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("visibilitychange", schedule);
      canvas.removeEventListener("webglcontextlost", lost);
    };
    return schedule;
  }

  destroy() {
    if (this.disposed) return;
    this.disposed = true;
    this.finish();
    this.stop();
    this.intersection.disconnect();
    this.mark.removeEventListener("pointermove", this.move);
    this.mark.removeEventListener("pointerleave", this.leave);
    window.removeEventListener("route:revealed", this.wake);
    window.removeEventListener("dust:rise", this.rise);
    this.director?.destroy();
  }
}

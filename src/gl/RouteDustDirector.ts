import { erodeCells } from "@/lib/erodeCells";
import { nextFrame } from "@/lib/scroll";

type Point = { x: number; y: number };
type Phase = "cover" | "reveal";

export class RouteDustDirector {
  private context: CanvasRenderingContext2D | null;
  /** Cancels the frame queued on the shared loop. */
  private frame?: () => void;
  private finish?: () => void;
  private ambient = false;
  private tickets = false;
  private burst?: Point & { time: number };

  private strike = (event: Event) => {
    if (!this.tickets || !this.ambient) return;
    this.burst = { ...(event as CustomEvent<Point>).detail, time: performance.now() };
    this.wakeTickets();
  };
  private readonly grains = Array.from({ length: 200 }, () => [Math.random(), Math.random(), Math.random()]);

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.context = canvas.getContext("2d");
    window.addEventListener("dust:burst", this.strike);
    for (const event of ["resize", "scroll"]) {
      window.addEventListener(event, this.wakeTickets, { passive: true });
    }
  }

  private stop() {
    this.frame?.();
    this.frame = undefined;
  }

  private resize() {
    const { canvas } = this;
    if (canvas.width !== innerWidth) canvas.width = innerWidth;
    if (canvas.height !== innerHeight) canvas.height = innerHeight;
  }

  private wakeTickets = () => {
    if (!this.frame && this.tickets && this.canvas.dataset.routeDust === "ambient") {
      this.frame = nextFrame(this.drift);
    }
  };

  private drift = (time: number) => {
    this.frame = undefined;
    // The footer hides this layer, and every position depends on the time alone, so nothing is lost by waiting.
    if (!this.tickets && document.documentElement.hasAttribute("data-footer-visible")) {
      this.frame = nextFrame(this.drift);
      return;
    }
    this.resize();
    const { width, height } = this.canvas;
    const context = this.context;
    const driftTime = this.tickets ? 0 : time;
    if (context) {
      context.clearRect(0, 0, width, height);
      context.fillStyle = "#edece7";
      for (const [x, y, seed] of this.grains) {
        context.globalAlpha = .075 + seed * .15;
        context.fillRect((x * width + 7 * Math.sin(driftTime * .00018 + y * 12) + width) % width,
          (1 + y - (driftTime * (.000006 + seed * .000008)) % 1) % 1 * height, seed > .94 ? 2 : 1, 1);
      }
      if (this.burst) {
        const age = (time - this.burst.time) / 450;
        if (age >= 1) this.burst = undefined;
        else for (const [x, y, seed] of this.grains.slice(0, 12)) {
          context.fillStyle = seed > .5 ? "#e02d2d" : "#edece7";
          context.globalAlpha = 1 - age;
          context.fillRect(this.burst.x + (x - .5) * age * 140, this.burst.y + (y - .5) * age * 115, 2, 1);
        }
      }
      context.globalAlpha = 1;
    }
    if (!this.tickets || this.burst) this.frame = nextFrame(this.drift);
  };

  idle(ambient: boolean, tickets = this.tickets) {
    this.ambient = ambient;
    this.tickets = tickets;
    this.canvas.toggleAttribute("data-tickets-ambient", tickets);
    if (!tickets) this.burst = undefined;
    if (this.finish || ["covered", "converge"].includes(this.canvas.dataset.routeDust ?? "")) return;
    this.stop();
    if (ambient) {
      this.canvas.dataset.routeDust = "ambient";
      this.frame = nextFrame(this.drift);
    } else {
      this.canvas.dataset.routeDust = "idle";
    }
  }

  play(phase: Phase, origin: Point, duration: number, reduced: boolean) {
    this.finish?.();
    this.stop();
    this.resize();
    const { canvas, context } = this;
    const { width, height } = canvas;
    const reveal = phase === "reveal";
    const rows = reduced ? [] : erodeCells(width, height, origin.x, origin.y, width < 768 ? 8 : 12, .78, .12);
    canvas.dataset.routeDust = phase;
    /** The cells on the front: x, y, size, slide and tone for each, reused from frame to frame. */
    const edge: number[] = [];

    return new Promise<void>(resolve => {
      let started: number | undefined;
      const timeout = window.setTimeout(() => settle(), duration + 220);
      const paint = (progress: number) => {
        canvas.dataset.dustElapsed = String(Math.round(progress * duration));
        if (!context) {
          canvas.style.background = "#0e0d0f";
          canvas.style.opacity = String(reveal ? 1 - progress : progress);
          return;
        }
        context.clearRect(0, 0, width, height);
        context.fillStyle = "#0e0d0f";
        if (reduced || (reveal && progress === 0) || (!reveal && progress === 1)) {
          context.globalAlpha = reveal ? 1 - progress : progress;
          context.fillRect(0, 0, width, height);
          context.globalAlpha = 1;
          return;
        }
        const threshold = progress * 1.02;
        edge.length = 0;
        for (const { y, h, cells } of rows) {
          let start = -1, end = 0;
          for (const { x, w, delay } of cells) {
            const delta = threshold - delay;
            const opaque = reveal ? delta < 0 : delta > .09;
            if (opaque) {
              if (start < 0) start = x;
              end = x + w;
            } else if (start >= 0) {
              context.fillRect(start, y, end - start, h);
              start = -1;
            }
            if (progress > 0 && progress < 1 && delta > -.045 && delta < .15) {
              edge.push(x, y, w, delta, (Math.imul(x + 47, y + 131) % 97) / 97);
            }
          }
          if (start >= 0) context.fillRect(start, y, end - start, h);
        }
        for (let i = 0; i < edge.length; i += 5) {
          const x = edge[i], y = edge[i + 1], size = edge[i + 2], slide = edge[i + 3], tone = edge[i + 4];
          const fleckX = x + (x - origin.x) * slide * .38 + size * tone;
          const fleckY = y + (y - origin.y) * slide * .38 + size * (1 - tone);
          context.fillStyle = "#151317";
          if (!reveal && slide > 0) {
            const clump = size * Math.min(1, slide * 13);
            context.fillRect(x + (size - clump) * tone, y + (size - clump) * (1 - tone), clump, clump);
          }
          context.fillStyle = tone > .89 ? "#e02d2d" : "#edece7";
          context.globalAlpha = (.17 + tone * .52) * Math.max(0, 1 - Math.abs(slide - .035) * 8);
          context.fillRect(fleckX, fleckY, tone > .75 ? 2 : 1, 1);
          context.fillRect(fleckX + size * .35, fleckY - size * .43, 1, 1);
          context.globalAlpha = 1;
        }
      };
      const settle = () => {
        clearTimeout(timeout);
        this.stop();
        this.finish = undefined;
        paint(1);
        if (reveal) {
          canvas.style.removeProperty("background");
          canvas.style.removeProperty("opacity");
          this.idle(this.ambient);
        } else canvas.dataset.routeDust = "covered";
        resolve();
      };
      this.finish = settle;
      const tick = (time: number) => {
        started ??= time;
        const progress = Math.min(1, (time - started) / duration);
        if (progress === 1) settle();
        else {
          paint(progress);
          this.frame = nextFrame(tick);
        }
      };
      paint(0);
      this.frame = nextFrame(tick);
    });
  }

  destroy() {
    window.removeEventListener("dust:burst", this.strike);
    for (const event of ["resize", "scroll"]) {
      window.removeEventListener(event, this.wakeTickets);
    }
    this.finish?.();
    this.stop();
  }
}

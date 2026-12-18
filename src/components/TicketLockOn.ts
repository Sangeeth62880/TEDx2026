import { siteCopy } from "@/content/content";
import type { RouteDustDirector } from "@/gl/RouteDustDirector";

type Point = { x: number; y: number };
type Frame = { left: number; top: number; width: number; height: number };
const pointFrame = ({ x, y }: Point): Frame => ({ left: x - 14, top: y - 14, width: 28, height: 28 });
const expo = (t: number) => t >= 1 ? 1 : 1 - 2 ** (-10 * t);
const glyphs = "ABCDEFGHJKLMNPQRTUVWXYZ0123456789";

export function ticketFrame() {
  return document.querySelector<HTMLElement>("[data-ticket-frame]")?.getBoundingClientRect();
}

export class TicketLockOn {
  private collapseStep = -1;

  constructor(private readonly page: HTMLElement, private readonly overlay: HTMLElement, private readonly mask: HTMLElement,
    private readonly brackets: HTMLElement, private readonly caption: HTMLElement, private readonly dust: RouteDustDirector) {}

  collapse(origin: Point, elapsed: number, duration: number, departingFrame?: Frame) {
    const progress = Math.min(1, Math.floor(elapsed / duration * 12) / 12);
    if (progress === this.collapseStep) return;
    this.collapseStep = progress;
    const { x, y } = origin;
    const width = innerWidth, height = innerHeight;
    const edge = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
    const radius = edge * expo(1 - progress);
    this.overlay.dataset.lockPhase = "collapse";
    // Clip the viewport-sized cover instead of promoting the full scrolling page.
    const hole = radius > 0 ? ` M${x + radius} ${y} A${radius} ${radius} 0 1 0 ${x - radius} ${y} A${radius} ${radius} 0 1 0 ${x + radius} ${y} Z` : "";
    this.mask.style.clipPath = `path(evenodd, "M0 0 H${width} V${height} H0 Z${hole}")`;
    this.dust.converge(origin, progress);
    if (departingFrame) this.frame(departingFrame, pointFrame(origin), progress, 12, true);
  }

  lock(origin: Point, elapsed: number, caption: boolean) {
    this.overlay.dataset.lockPhase = "lock";
    this.page.style.visibility = "hidden";
    this.dust.clearLock();
    this.frame(pointFrame(origin), pointFrame(origin), 1);
    this.brackets.toggleAttribute("data-slice", caption && elapsed >= 100 && elapsed < 200);
    if (!caption) return;
    const text = siteCopy.booking.locking;
    const step = Math.min(text.length, Math.floor(elapsed / 16));
    this.caption.textContent = [...text].map((char, i) => i < step ? char : glyphs[(i * 7 + step * 13) % glyphs.length]).join("");
  }

  resolve(origin: Point, destination: Frame, progress: number, label: boolean) {
    this.overlay.dataset.lockPhase = "resolve";
    this.page.style.removeProperty("visibility");
    this.brackets.removeAttribute("data-slice");
    this.frame(pointFrame(origin), destination, progress);
    this.brackets.hidden = progress >= 1;
    this.caption.textContent = label ? siteCopy.booking.resolved : "";
  }

  frame(from: Frame, to: Frame, progress: number, steps = 6, easeIn = false) {
    const step = Math.min(1, Math.floor(progress * steps) / steps);
    const t = easeIn ? 1 - expo(1 - step) : expo(step);
    this.brackets.hidden = false;
    this.brackets.style.left = `${from.left + (to.left - from.left) * t}px`;
    this.brackets.style.top = `${from.top + (to.top - from.top) * t}px`;
    this.brackets.style.width = `${from.width + (to.width - from.width) * t}px`;
    this.brackets.style.height = `${from.height + (to.height - from.height) * t}px`;
  }

  intro(origin: Point, destination: Frame, progress: number) {
    this.overlay.dataset.lockPhase = "intro";
    this.frame(pointFrame(origin), destination, progress);
  }

  clear() {
    this.collapseStep = -1;
    this.mask.style.removeProperty("clip-path");
    delete this.overlay.dataset.lockPhase;
    this.page.style.removeProperty("visibility");
    this.brackets.hidden = true;
    this.brackets.removeAttribute("data-slice");
    this.caption.textContent = "";
    this.dust.clearLock();
  }
}

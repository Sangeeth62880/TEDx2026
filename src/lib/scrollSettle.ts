import { ScrollTrigger } from "gsap/ScrollTrigger";
import type Lenis from "lenis";
import { scrollSettle as config } from "@/config/scrollSettle";
import { clampUnit } from "./baseline";
import { prefersReducedMotion } from "./motion";

const { flags } = config;
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const smooth = (t: number) => t * t * (3 - 2 * t);
/** Whole pixels: this close to a rest position counts as resting on it. */
const AT_REST = 2;

/**
 * Rests the home sections full screen. Only the visitor's own wheel, key or touch scrolling can lead to a settle:
 * link jumps, restored positions, snaps inside a pin and scrollbar drags never do. Any input cancels it, except the
 * rest of a wheel gesture that a section in `stops` has caught.
 */
export function createScrollSettle(scroller: Lenis, scrollKeys: ReadonlySet<string>) {
  const touchDevice = matchMedia("(hover: none), (pointer: coarse)");
  let points: number[] = [];
  let pins: { start: number; end: number }[] = [];
  /** Rest positions that also stop a scroll heading past them. */
  let stops: number[] = [];
  let reach = 0, dwellReach = 0, dwellSpeed = 1, stopSpeed = 1;

  let y = scroller.scroll, speed = 0;
  let lastInput = 0;
  let touching = false, pressed = false;
  /** The last input that moved the page, until the page rests or something else takes over. */
  let driver: "wheel" | "key" | "touch" | undefined;
  /** Where this stretch of scrolling began, and whether it has gone far enough to settle. */
  let origin = y, armed = false;
  /** The rest position the page is leaving. It never pulls the visitor back while they move away from it. */
  let home: number | undefined;
  /** Where a running settle is heading. */
  let target: number | undefined;
  /** The rest position being crossed slowly, and when that began. */
  let crossing: number | undefined, crossingSince = 0;
  /** The stop holding the rest of a wheel gesture, since when, and how large its steps were. */
  let stop: { since: number; step: number } | undefined;
  let wheelStep = 0;

  const available = () => !prefersReducedMotion() && (flags.SCROLL_SETTLE_TOUCH || !touchDevice.matches);
  const pinned = () => pins.some(pin => y > pin.start + AT_REST && y < pin.end - AT_REST);
  const nearest = () => points.reduce<number | undefined>((best, point) =>
    best === undefined || Math.abs(point - y) < Math.abs(best - y) ? point : best, undefined);

  function measure() {
    cancel();
    points = [];
    pins = [];
    stops = [];
    stop = undefined;
    home = crossing = undefined;
    if (location.pathname !== "/") return;
    const limit = ScrollTrigger.maxScroll(window), triggers = ScrollTrigger.getAll();
    for (const [index, id] of config.sections.entries()) {
      const section = document.getElementById(id);
      if (!section) continue;
      // Journey is pinned by ScrollTrigger; Speakers sticks by CSS and its trigger, named after it, covers the hold.
      const pin = triggers.find(trigger => trigger.trigger === section && (trigger.pin || trigger.vars.id === id));
      if (pin) {
        pins.push({ start: pin.start, end: pin.end });
        points.push(pin.start, pin.end);
      } else {
        points.push(index ? section.getBoundingClientRect().top + scrollY : 0);
        if (config.stops.includes(id)) stops.push(Math.min(limit, Math.round(points[points.length - 1])));
      }
    }
    points = points.map(point => Math.min(limit, Math.round(point)));
    reach = config.captureDistance * innerHeight;
    dwellReach = config.dwellRange * innerHeight;
    dwellSpeed = config.dwellVelocity * innerHeight;
    stopSpeed = config.stopVelocity * innerHeight;
  }

  /** Hands the page back where it stands. Until the visitor scrolls again, nothing settles. */
  function release() {
    driver = undefined;
    armed = false;
    origin = y;
  }
  function cancel() {
    if (target === undefined) return;
    // The visitor has declined this one, so scrolling away from it must not bring them back.
    home = target;
    target = undefined;
    // Otherwise the next wheel step would add to the settle's target instead of the current position.
    scroller.reset();
    release();
  }
  function drive(kind: NonNullable<typeof driver>) {
    if (!driver) {
      origin = y;
      armed = false;
      home = points.find(point => Math.abs(point - y) <= AT_REST) ?? home;
    }
    driver = kind;
  }

  function input() {
    lastInput = performance.now();
    stop = undefined;
    cancel();
  }
  function wheel(event: WheelEvent) {
    // Trackpads end a gesture with empty events.
    if (!event.deltaX && !event.deltaY) return;
    const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY);
    if (stop && !sideways && event.deltaY > 0 && !event.ctrlKey && !event.shiftKey && holds(event.deltaY)) {
      lastInput = performance.now();
      return;
    }
    input();
    wheelStep = event.deltaY;
    if (sideways && event.target instanceof Element && event.target.closest("[data-lenis-prevent-horizontal]")) release();
    else if (event.deltaY && !event.ctrlKey && !event.shiftKey) drive("wheel");
  }
  /** Whether this wheel step still belongs to the gesture that a stop has caught. */
  function holds(step: number) {
    const now = performance.now(), arrived = target === undefined;
    if (step > stop!.step * config.stopPush || now - stop!.since > config.stopMaxMs || arrived && now - lastInput >= config.idleDelay) return false;
    stop!.step = Math.max(step, stop!.step * .95);
    return true;
  }
  function keydown(event: KeyboardEvent) {
    input();
    if (scrollKeys.has(event.key)) drive("key");
    else release();
  }
  function pointerdown(event: PointerEvent) {
    input();
    if (event.pointerType === "touch") return;
    pressed = true;
    release();
  }
  function pointermove(event: PointerEvent) { if (!event.buttons) pressed = false; }
  function pointerup() { pressed = false; }
  function touchstart() { touching = true; input(); }
  function touchmove() { lastInput = performance.now(); drive("touch"); }
  function touchend(event: TouchEvent) { touching = event.touches.length > 0; lastInput = performance.now(); }
  /** A carousel or another inner scroller is still moving. */
  function innerScroll(event: Event) { if (event.target !== document) lastInput = performance.now(); }

  const listening = new AbortController();
  // Capture, so a settle has stopped before Lenis or a section handles the same input.
  const options = { capture: true, passive: true, signal: listening.signal };
  window.addEventListener("wheel", wheel, options);
  window.addEventListener("keydown", keydown, options);
  window.addEventListener("pointerdown", pointerdown, options);
  window.addEventListener("pointermove", pointermove, options);
  window.addEventListener("pointerup", pointerup, options);
  window.addEventListener("pointercancel", pointerup, options);
  window.addEventListener("touchstart", touchstart, options);
  window.addEventListener("touchmove", touchmove, options);
  window.addEventListener("touchend", touchend, options);
  window.addEventListener("touchcancel", touchend, options);
  window.addEventListener("scroll", innerScroll, options);
  ScrollTrigger.addEventListener("refresh", measure);

  function settle() {
    const point = nearest();
    const from = origin;
    release();
    if (point === undefined || pinned() || !available()) return;
    const distance = Math.abs(point - y);
    if (distance <= AT_REST || distance > reach) return;
    // Leaving in small steps has to work too, or the visitor would be held at the section.
    if (point === home && distance > Math.abs(point - from)) return;
    glide(point, config.settleDuration);
  }
  function glide(point: number, duration: number) {
    target = point;
    scroller.scrollTo(point, {
      duration,
      easing: easeOutCubic,
      onComplete: () => { target = undefined; y = home = point; release(); },
    });
  }
  /** Catches a slow or medium wheel scroll that would carry past a stop. Returns whether it did. */
  function halt() {
    if (driver !== "wheel" || wheelStep <= 0 || !available()) return false;
    // A fling that starts close by is still speeding up here. Lenis covers this share of the remaining way per second, so
    // the way left tells how fast it is about to be.
    const pending = (scroller.targetScroll - y) * (scroller.options.lerp ?? .1) * 60;
    if (Math.max(speed, pending) > stopSpeed) return false;
    // easeOutCubic starts at three times its average speed, so from here the glide begins as fast as the page moves.
    const point = stops.find(at => at > y + AT_REST && at - y <= speed * config.settleDuration / 3 && scroller.targetScroll > at + AT_REST);
    if (point === undefined) return false;
    stop = { since: performance.now(), step: wheelStep };
    release();
    glide(point, Math.min(config.settleDuration, Math.max(.25, 3 * (point - y) / speed)));
    return true;
  }

  return {
    /** Runs once per tick, after Lenis has moved the page. */
    frame(position: number, velocity: number) {
      y = position;
      speed = Math.abs(velocity);
      if (!flags.SCROLL_SETTLE || !points.length) return;
      if (target !== undefined) {
        // Something else moved the page, or stopped Lenis.
        if (scroller.isScrolling !== "smooth") { target = undefined; release(); }
        return;
      }
      if (home !== undefined && Math.abs(home - y) > reach) home = undefined;
      if (scroller.isStopped) release();
      // The page moves without Lenis although the wheel was last: a scrollbar drag, or a snap inside a pin.
      if (driver === "wheel" && scroller.isScrolling === "native") release();
      if (!driver) { origin = y; return; }
      if (halt()) return;
      armed ||= Math.abs(y - origin) >= config.rearmDistance;
      if (armed && !touching && !pressed && speed < config.velocityThreshold && performance.now() - lastInput >= config.idleDelay) settle();
    },
    /** True for a wheel step that a stop has taken. */
    held: () => stop !== undefined,
    /** Takes a little off a slow wheel step while a section crosses its rest position. Returns 1 for no change. */
    dwell() {
      if (!flags.SCROLL_DWELL || !available()) return 1;
      const point = nearest();
      const near = point === undefined ? 0 : 1 - Math.abs(point - y) / dwellReach;
      if (near <= 0) { crossing = undefined; return 1; }
      if (point === home || pinned()) return 1;
      const slow = clampUnit((1 - speed / dwellSpeed) / .4);
      if (!slow) return 1;
      const now = performance.now();
      if (crossing !== point) { crossing = point; crossingSince = now; }
      const left = clampUnit((1 - (now - crossingSince) / config.dwellMaxMs) * 2);
      return 1 - config.dwellMaxReduction * smooth(near) * smooth(slow) * smooth(left);
    },
    /** A link, a restored position or a jump takes over the page. */
    yieldToJump() { target = stop = undefined; release(); },
    destroy() {
      listening.abort();
      ScrollTrigger.removeEventListener("refresh", measure);
    },
  };
}
export type ScrollSettle = ReturnType<typeof createScrollSettle>;

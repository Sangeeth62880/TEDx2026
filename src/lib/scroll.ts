"use client";

import { useSyncExternalStore } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { prefersReducedMotion, settleAnomaly } from "./motion";
import { connectPerformance, renderStats } from "./performance";
import { createScrollSettle, type ScrollSettle } from "./scrollSettle";

gsap.registerPlugin(ScrollTrigger);

let queued = new Set<(now: number) => void>();
let running = new Set<(now: number) => void>();
function flushFrames() {
  const batch = running;
  running = queued;
  queued = batch;
  const now = performance.now();
  running.forEach(callback => callback(now));
  running.clear();
}

export function nextFrame(callback: (now: number) => void) {
  queued.add(callback);
  return () => { queued.delete(callback); running.delete(callback); };
}

const scrollKeys = new Set([" ", "PageUp", "PageDown", "ArrowUp", "ArrowDown", "Home", "End"]);
const idle = { y: 0, progress: 0, velocity: 0 };
let snapshot = idle;
let scrollLocks = 0;
let previousOverflow = "";
let lenis: Lenis | undefined;
let settle: ScrollSettle | undefined;
let activeLenisInstances = 0;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function setScroll(y: number, progress: number, velocity: number) {
  const next = Math.abs(velocity) < 0.1 ? 0 : velocity;
  if (y === snapshot.y && progress === snapshot.progress && next === snapshot.velocity) return;
  snapshot = { y, progress, velocity: next };
  listeners.forEach((listener) => listener());
}

export const getScrollSnapshot = () => snapshot;

export function useScrollVelocity() {
  return useSyncExternalStore(subscribe, () => snapshot.velocity, () => 0);
}

export function connectGlobalMotion() {
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reportTriggers = (event: Event) => {
    const report = (event as CustomEvent<(triggers: { id: string; pin: boolean }[]) => void>).detail;
    if (typeof report === "function") report(ScrollTrigger.getAll().map(({ trigger, pin }) => ({ id: trigger?.id ?? "", pin: Boolean(pin) })));
  };
  const perfDebug = new URLSearchParams(location.search).has("perf");
  const reportLenis = (event: Event) => {
    (event as CustomEvent<(instances: number) => void>).detail(activeLenisInstances);
  };
  if (perfDebug) window.addEventListener("perf:lenis", reportLenis);
  if (perfDebug) window.addEventListener("perf:scroll-triggers", reportTriggers);
  const perf = connectPerformance();
  gsap.ticker.lagSmoothing(0);
  ScrollTrigger.config({ ignoreMobileResize: true, autoRefreshEvents: "resize" });
  let disposed = false;
  const critical = document.querySelectorAll<HTMLImageElement>('#hero picture img, [data-site-header] img');
  void Promise.all([document.fonts.ready, ...Array.from(critical, image => image.decode().catch(() => {}))])
    .then(() => { if (!disposed) ScrollTrigger.refresh(); });
  let reduced = preference.matches;
  const scroller = new Lenis({
    autoRaf: false, smoothWheel: !reduced, syncTouch: false, gestureOrientation: "vertical",
    // Shift turns the wheel sideways, but some platforms still report it as vertical. It belongs to the native scroller.
    virtualScroll: data => {
      if (data.event.type !== "wheel") return true;
      if (data.event.shiftKey) return false;
      if (settle?.held()) {
        // Lenis leaves a refused event to the browser, which would scroll by it.
        if (data.event.cancelable) data.event.preventDefault();
        return false;
      }
      if (!data.deltaY || data.event.ctrlKey) return true;
      data.deltaY *= settle?.dwell() ?? 1;
      if (!wheelGate || reduced) return true;
      const target = scroller.isScrolling === "smooth" ? scroller.targetScroll : scroller.actualScroll;
      data.deltaY = wheelGate(data.deltaY, target, data.event.timeStamp);
      if (data.deltaY) return true;
      if (data.event.cancelable) data.event.preventDefault();
      return false;
    },
  });
  lenis = scroller;
  const settler = settle = createScrollSettle(scroller, scrollKeys);
  activeLenisInstances++;
  if (scrollLocks) scroller.stop();

  let lastY = scroller.scroll;
  const unlisten = scroller.on("scroll", () => ScrollTrigger.update());
  const resize = () => scroller.resize();
  // Firefox starts key scrolling in steps too small for the drift check in frame().
  const yieldToKeys = (event: KeyboardEvent) => {
    if (scrollKeys.has(event.key) && scroller.isScrolling === "smooth") scroller.reset();
  };
  window.addEventListener("keydown", yieldToKeys);
  ScrollTrigger.addEventListener("refreshInit", resize);

  const frame = (time: number, deltaMs: number) => {
    perf.frame(time * 1000, deltaMs);
    renderStats.calls = renderStats.triangles = renderStats.particles = 0;
    // A key press, scrollbar drag or focus moved the page while Lenis was still easing a wheel
    // gesture. Yield to it, or the next raf would write the old target over that input.
    if (scroller.isScrolling === "smooth" && Math.abs(scroller.actualScroll - scroller.animatedScroll) > 2) scroller.reset();
    scroller.raf(time * 1000);
    const y = scroller.isScrolling === "smooth" ? scroller.scroll : scroller.actualScroll;
    const dt = Math.max(deltaMs, 1);
    const raw = (y - lastY) * 1000 / dt;
    const alpha = 1 - Math.exp(-dt / 90);
    const speed = reduced ? 0 : snapshot.velocity + (raw - snapshot.velocity) * alpha;
    lastY = y;
    const progress = scroller.limit > 0 ? gsap.utils.clamp(0, 1, y / scroller.limit) : 0;
    setScroll(y, progress, speed);
    settler.frame(y, speed);
  };

  function changePreference() {
    reduced = preference.matches;
    if (reduced) {
      scroller.scrollTo(scroller.actualScroll, { immediate: true, force: true });
      settleAnomaly();
    }
    scroller.options.smoothWheel = !reduced;
  }

  function visibility() { if (document.hidden) gsap.ticker.sleep(); else gsap.ticker.wake(); }
  preference.addEventListener("change", changePreference);
  document.addEventListener("visibilitychange", visibility);
  gsap.ticker.add(frame, false, true);
  gsap.ticker.add(flushFrames);

  return () => {
    disposed = true;
    if (perfDebug) window.removeEventListener("perf:lenis", reportLenis);
    if (perfDebug) window.removeEventListener("perf:scroll-triggers", reportTriggers);
    perf.destroy();
    gsap.ticker.remove(frame);
    gsap.ticker.remove(flushFrames);
    ScrollTrigger.removeEventListener("refreshInit", resize);
    preference.removeEventListener("change", changePreference);
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("keydown", yieldToKeys);
    unlisten();
    settler.destroy();
    if (settle === settler) settle = undefined;
    scroller.destroy();
    activeLenisInstances--;
    settleAnomaly();
    if (lenis === scroller) lenis = undefined;
    setScroll(0, 0, 0);
  };
}

export function navigationEase(t: number) {
  if (t <= 0 || t >= 1) return t;
  // Solve x on the cubic Bézier before reading its y coordinate.
  let lo = 0, hi = 1;
  for (let i = 0; i < 16; i++) {
    const u = (lo + hi) / 2, v = 1 - u;
    const x = 3 * v * v * u * .76 + 3 * v * u * u * .24 + u ** 3;
    if (x < t) lo = u; else hi = u;
  }
  const u = (lo + hi) / 2;
  return u * u * (3 - 2 * u);
}

/** Sections that enter through a scrubbed transition: links land where it has finished instead of inside it. */
const rests = new Map<Element, () => number>();
export function registerSectionRest(element: Element, position: () => number) {
  rests.set(element, position);
  return () => { if (rests.get(element) === position) rests.delete(element); };
}

/** Lets a pinned section shorten wheel steps: it gets the step, the position the page is easing to and the time. */
type WheelGate = (delta: number, target: number, time: number) => number;
let wheelGate: WheelGate | undefined;
export function registerWheelGate(gate: WheelGate) {
  wheelGate = gate;
  return () => { if (wheelGate === gate) wheelGate = undefined; };
}

/** A snap still finishing inside a pin would pull the page away from where a link is taking it. */
function stopSnaps() {
  for (const { vars, getTween } of ScrollTrigger.getAll()) {
    // 0 while nothing snaps, although the types promise a tween.
    const tween = vars.snap ? getTween(true) as gsap.core.Tween | 0 | undefined : undefined;
    if (!tween) continue;
    tween.kill();
    // ScrollTrigger forgets a finished snap here; a killed one would block every later snap.
    tween.eventCallback("onComplete")?.();
  }
}

/** An interruptible glide to a document position. Without smooth scrolling it jumps. */
export function glideTo(y: number, duration: number) {
  settle?.yieldToJump();
  stopSnaps();
  if (!lenis || prefersReducedMotion()) window.scrollTo({ top: y, behavior: "instant" });
  else lenis.scrollTo(y, duration ? { duration, easing: navigationEase } : { immediate: true, force: true });
}

export function scrollToSection(element: HTMLElement, motion?: { duration: number; easing: (value: number) => number; toTop?: boolean }) {
  settle?.yieldToJump();
  stopSnaps();
  const arrive = () => window.dispatchEvent(new CustomEvent<HTMLElement>("anchor:arrive", { detail: element }));
  if (!lenis || prefersReducedMotion()) {
    if (motion?.toTop) window.scrollTo({ top: 0, behavior: "instant" });
    else element.scrollIntoView({ behavior: "instant" });
    arrive();
    return;
  }
  lenis.scrollTo(motion?.toTop ? 0 : rests.get(element)?.() ?? element, {
    ...(motion ?? { duration: 1.4, easing: navigationEase }),
    onComplete: arrive,
  });
}

export function lockScroll() {
  const root = document.documentElement;
  if (scrollLocks++ === 0) {
    previousOverflow = root.style.overflow;
    root.style.overflow = "hidden";
    lenis?.stop();
  }
  let locked = true;
  return () => {
    if (!locked) return;
    locked = false;
    if (--scrollLocks === 0) {
      root.style.overflow = previousOverflow;
      lenis?.start();
    }
  };
}

/** Jumps to a section, or to a saved position once the pins that give the page its height are back. */
export function resetRouteScroll(target?: HTMLElement | number, refresh = true) {
  settle?.yieldToJump();
  if (typeof target === "number") {
    refreshRouteScroll();
    lenis?.resize();
    if (lenis) lenis.scrollTo(target, { immediate: true, force: true });
    else window.scrollTo({ top: target, behavior: "instant" });
    ScrollTrigger.update();
    return;
  }
  const section = target;
  lenis?.resize();
  const rest = section && rests.get(section)?.();
  if (lenis) lenis.scrollTo(rest ?? section ?? 0, { immediate: true, force: true });
  else window.scrollTo({ top: 0, behavior: "instant" });
  if (refresh) refreshRouteScroll();
}

export const refreshRouteScroll = () => ScrollTrigger.refresh();

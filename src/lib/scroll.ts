"use client";

import { useSyncExternalStore } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { prefersReducedMotion, settleAnomaly } from "./motion";
import { connectObserver } from "./observer";

gsap.registerPlugin(ScrollTrigger);

const idle = { y: 0, progress: 0, velocity: 0 };
let snapshot = idle;
let scrollLocks = 0;
let previousOverflow = "";
let lenis: Lenis | undefined;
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
  const pointer = connectObserver();
  let reduced = preference.matches;
  const scroller = new Lenis({ autoRaf: false, smoothWheel: !reduced, syncTouch: false });
  lenis = scroller;
  if (scrollLocks) scroller.stop();

  let lastY = scroller.scroll;
  const unlisten = scroller.on("scroll", () => ScrollTrigger.update());
  const resize = () => scroller.resize();
  ScrollTrigger.addEventListener("refreshInit", resize);

  const frame = (time: number, deltaMs: number) => {
    scroller.raf(time * 1000);
    pointer.update(deltaMs);
    const y = scroller.isScrolling === "smooth" ? scroller.scroll : scroller.actualScroll;
    const dt = Math.max(deltaMs, 1);
    const raw = (y - lastY) * 1000 / dt;
    const alpha = 1 - Math.exp(-dt / 90);
    const speed = reduced ? 0 : snapshot.velocity + (raw - snapshot.velocity) * alpha;
    lastY = y;
    const progress = scroller.limit > 0 ? gsap.utils.clamp(0, 1, y / scroller.limit) : 0;
    setScroll(y, progress, speed);
  };

  function changePreference() {
    reduced = preference.matches;
    if (reduced) {
      scroller.scrollTo(scroller.actualScroll, { immediate: true, force: true });
      settleAnomaly();
    }
    scroller.options.smoothWheel = !reduced;
  }

  preference.addEventListener("change", changePreference);
  gsap.ticker.add(frame, false, true);
  ScrollTrigger.refresh();

  return () => {
    gsap.ticker.remove(frame);
    ScrollTrigger.removeEventListener("refreshInit", resize);
    preference.removeEventListener("change", changePreference);
    unlisten();
    scroller.destroy();
    pointer.destroy();
    settleAnomaly();
    if (lenis === scroller) lenis = undefined;
    setScroll(0, 0, 0);
  };
}

export function scrollToSection(element: HTMLElement, motion?: { duration: number; easing: (value: number) => number; toTop?: boolean }) {
  if (!lenis || prefersReducedMotion()) {
    if (motion?.toTop) window.scrollTo({ top: 0, behavior: "instant" });
    else element.scrollIntoView({ behavior: "instant" });
    return;
  }
  lenis.scrollTo(motion?.toTop ? 0 : element, motion ?? { duration: 1.4, easing: gsap.parseEase("power3.inOut") });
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

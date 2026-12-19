import { ScrollTrigger } from "gsap/ScrollTrigger";
import { clampUnit } from "@/lib/baseline";
import { handover, leave, through } from "@/lib/handover";
import { claimAnomaly, motionPriority } from "@/lib/motion";
import { glideTo, registerSectionRest } from "@/lib/scroll";
import { speakersSection as config } from "@/data/speakers";
import gsap from "gsap";
import type { PortraitStage } from "./PortraitStage";

const { intro, pin, snap } = config;
const { enter } = handover;
const ease = gsap.parseEase("power2.out");
/** The index rests its inactive names at this opacity (speakers.module.css). */
const inactiveName = .3;

export const PINNED_MEDIA = "(min-width: 48rem) and (prefers-reduced-motion: no-preference)";
export type PassageMode = "pinned" | "flow" | "reduced";

type Parts = {
  mode: PassageMode;
  count: number;
  holder: HTMLElement;
  view: HTMLElement;
  frame: HTMLElement;
  stage: PortraitStage;
  /** The name index follows the portrait at the midpoint of a change. */
  onActive: (index: number) => void;
  /** Scrolling moved while a panel held the section. */
  onEscape: () => void;
};

/**
 * One controller for Journey → Speakers → the countdown. The fades are functions of the scroll position, so they reverse
 * exactly, and frames only read geometry cached on ScrollTrigger refresh.
 */
export function createPassage(parts: Parts) {
  const { mode, count, holder, view, frame, stage } = parts;
  const pinned = mode === "pinned", slices = pin.perSpeakerVh * count / 100;
  const journey = document.getElementById("journey");
  const outgoing = journey ? ["h2", "[data-journey-window]", "[data-journey-transport]"].map(part => journey.querySelector<HTMLElement>(part)) : [];
  const heads = [...view.querySelectorAll<HTMLElement>("[data-enter]")];
  const names = [...view.querySelectorAll<HTMLElement>("[data-speaker-item]")];
  /** Document px: the section, and the stretch over which the speakers change. */
  const g = { vh: innerHeight, top: 0, bottom: 0, start: 0, end: 0 };
  let lastY = NaN;
  let target = stage.current;
  let shownName = target;
  let forced: number | undefined;
  let held = false, heldAt = 0;
  let disposed = false;
  let anchor: number | undefined, anchorTimer: ReturnType<typeof setTimeout> | undefined;
  let bandLock: (() => void) | undefined;

  const positionOf = (index: number) => g.start + (count > 1 ? index / (count - 1) : 0) * (g.end - g.start);

  function measure() {
    const box = holder.getBoundingClientRect();
    g.vh = innerHeight;
    g.top = g.start = box.top + scrollY;
    g.bottom = box.bottom + scrollY;
    g.end = g.start + slices * g.vh;
    // The entrance scales the frame, so read its layout size.
    stage.resize(frame.offsetWidth, frame.offsetHeight);
    lastY = NaN;
  }
  /** Lengths follow the viewport height, so a resize inside the section keeps the speaker rather than the pixel. */
  function anchorResize() {
    // The first and last rest points sit on the edges, where scroll positions round either way.
    if (anchor === undefined && lastY > g.start - 2 && lastY < g.end + 2) anchor = clampUnit((lastY - g.start) / (g.end - g.start));
    clearTimeout(anchorTimer);
    // ScrollTrigger may skip or postpone its own refresh; settleResize runs on whichever comes first.
    anchorTimer = setTimeout(() => ScrollTrigger.refresh(), 600);
  }
  /** Runs once Journey's pin has its new length; any earlier measure still sees the old one. */
  function settleResize() {
    clearTimeout(anchorTimer);
    measure();
    if (anchor === undefined) return;
    heldAt = g.start + anchor * (g.end - g.start);
    anchor = undefined;
    glideTo(heldAt, 0);
  }

  // --- speaker changes -------------------------------------------------------------------------------------------

  function show(index: number, animate: boolean) {
    target = index;
    if (!animate && (stage.changing || stage.current !== index || shownName !== index)) {
      stage.set(index);
      rename(index);
    }
  }
  function rename(index: number) {
    if (shownName === index) return;
    shownName = index;
    parts.onActive(index);
  }
  /** Runs one change at a time and always ends on the latest target, however fast the scroll went. */
  function advance(now: number) {
    if (!stage.changing && target !== stage.current) stage.change(target, now);
    if (stage.changing && stage.progress(now) >= .5) rename(stage.current);
  }

  // --- entrance and exit -----------------------------------------------------------------------------------------

  /** Scrubs one element from `from` to its resting opacity, its part of the window starting `delay` late. */
  function fade(node: HTMLElement, progress: number, delay: number, from: number, transform: (left: number) => string) {
    const t = ease(clampUnit((progress - delay) / (1 - delay)));
    node.style.opacity = t < 1 ? (from + (1 - from) * t).toFixed(3) : "";
    node.style.transform = t < 1 ? transform(1 - t) : "";
  }
  const rise = (left: number) => `translateY(${(enter.shiftPx * left).toFixed(2)}px)`;
  const settle = (left: number) => `scale(${(1 + (intro.portraitScale - 1) * left).toFixed(4)})`;

  function scrub(y: number) {
    const top = (g.top - y) / g.vh, bottom = (g.bottom - y) / g.vh;
    for (const node of outgoing) leave(node, top);
    const progress = through(top, enter.from, enter.to);
    heads.forEach((node, i) => fade(node, progress, i * enter.stagger, enter.opacity, rise));
    // A name's own button already carries its resting opacity; its item only makes up the difference.
    names.forEach((node, i) => {
      const t = ease(clampUnit((progress - i * enter.nameStagger) / (1 - i * enter.nameStagger)));
      const from = enter.opacity / (i === shownName ? 1 : inactiveName);
      node.style.opacity = t < 1 ? (from + (1 - from) * t).toFixed(3) : "";
    });
    fade(frame, progress, 0, enter.opacity, settle);
    view.toggleAttribute("data-unmarked", progress < intro.markAt);
    leave(view, bottom);
  }

  /** Which speaker this scroll position belongs to. */
  function pick(y: number) {
    if (forced !== undefined && Math.abs(y - positionOf(forced)) < 2) forced = undefined;
    const slice = clampUnit((y - g.start) / Math.max(1, g.end - g.start));
    show(forced ?? Math.min(count - 1, Math.floor(slice * count + 1e-4)), y > g.start - g.vh && y < g.bottom);
  }

  function tick() {
    if (document.hidden || disposed) return;
    const y = scrollY;
    if (held && anchor === undefined && Math.abs(y - heldAt) > 4) { held = false; parts.onEscape(); }
    // One position past either end is enough to settle everything there.
    const at = Math.min(g.bottom + 1, Math.max(g.top - g.vh - 1, y));
    if (at !== lastY && anchor === undefined) {
      lastY = at;
      if (mode !== "reduced") scrub(at);
      if (pinned) pick(at);
    }
    if (at < g.top - g.vh || at > g.bottom) { rest(); return; }
    const now = performance.now();
    advance(now);
    const idle = config.flags.SPEAKER_SCAN_BAND && mode !== "reduced" && !stage.changing && !held;
    if (!idle) releaseBand();
    else bandLock ??= claimAnomaly(motionPriority.hud, () => { bandLock = undefined; });
    stage.draw(now, idle ? bandLock ? "run" : "hold" : "off");
  }
  function releaseBand() {
    const release = bandLock;
    bandLock = undefined;
    release?.();
  }
  /** Off screen: settle on the target so nothing is mid-change when the section returns. */
  function rest() {
    releaseBand();
    if (stage.changing || target !== stage.current) { stage.set(target); stage.rest(); rename(target); }
  }

  // --- input -----------------------------------------------------------------------------------------------------

  const release = () => { forced = undefined; };
  function goTo(index: number) {
    const next = Math.min(count - 1, Math.max(0, index));
    if (pinned) {
      forced = next;
      lastY = NaN;
      glideTo(positionOf(next), config.jump.duration);
    } else show(next, true);
  }

  const trigger = pinned ? ScrollTrigger.create({
    id: "speakers",
    trigger: holder,
    start: "top top",
    end: () => "+=" + slices * innerHeight,
    invalidateOnRefresh: true,
    snap: count > 1 ? {
      // A small free zone around each rest point, so arriving or leaving never flicks to the next speaker.
      snapTo: (value, self) => {
        if (held || anchor !== undefined || forced !== undefined) return value;
        const position = value * (count - 1), base = Math.floor(position + 1e-4), part = position - base;
        return Math.min(1, (base + Number(self && self.direction < 0 ? part > .92 : part > .08)) / (count - 1));
      },
      duration: { min: snap.minDuration, max: snap.maxDuration },
      delay: snap.delay,
      ease: snap.ease,
      inertia: false,
    } : undefined,
  }) : undefined;

  const unregister = pinned ? registerSectionRest(holder, () => g.start + 1) : undefined;

  measure();
  ScrollTrigger.addEventListener("refresh", settleResize);
  if (pinned) window.addEventListener("resize", anchorResize);
  // Capture, so a key that starts a jump clears the previous one before its own handler runs.
  for (const type of ["wheel", "touchstart", "keydown"]) window.addEventListener(type, release, { passive: true, capture: true });
  gsap.ticker.add(tick);
  tick();

  return {
    measure,
    goTo,
    get target() { return target; },
    /** While the profile panel is open, snapping waits and the index does not move. */
    hold(value: boolean) { held = value; heldAt = scrollY; },
    destroy() {
      disposed = true;
      gsap.ticker.remove(tick);
      ScrollTrigger.removeEventListener("refresh", settleResize);
      window.removeEventListener("resize", anchorResize);
      clearTimeout(anchorTimer);
      for (const type of ["wheel", "touchstart", "keydown"]) window.removeEventListener(type, release, true);
      unregister?.();
      trigger?.kill();
      releaseBand();
      view.removeAttribute("data-unmarked");
      for (const node of [view, frame, ...heads, ...names, ...outgoing])
        for (const property of ["opacity", "transform"]) node?.style.removeProperty(property);
      stage.rest();
    },
  };
}
export type Passage = ReturnType<typeof createPassage>;

import { ScrollTrigger } from "gsap/ScrollTrigger";
import { clampUnit } from "@/lib/baseline";
import { claimAnomaly, motionPriority } from "@/lib/motion";
import { glideTo, registerSectionRest, registerWheelGate } from "@/lib/scroll";
import { speakersSection as config } from "@/data/speakers";
import gsap from "gsap";
import type { PortraitStage } from "./PortraitStage";
import { createWheelSteps } from "./wheelSteps";

const { exit, enter, outro, pin, snap } = config;
const ease = gsap.parseEase("power2.out");

export const PINNED_MEDIA = "(min-width: 48rem) and (prefers-reduced-motion: no-preference)";
export type PassageMode = "pinned" | "flow" | "reduced";

/** 0 to 1 as an edge rises from one viewport position to another. */
const through = (position: number, from: number, to: number) => clampUnit((from - position) / (from - to));

type Parts = {
  mode: PassageMode;
  count: number;
  holder: HTMLElement;
  view: HTMLElement;
  frame: HTMLElement;
  stage: PortraitStage;
  cell: number;
  /** The profile and the index change together with the portrait. */
  onActive: (index: number, animate: boolean) => void;
};

/**
 * One controller for Journey → Speakers and the outro inside the portrait frame. Both are functions of the scroll
 * position, so they reverse exactly, and frames only read geometry cached on ScrollTrigger refresh.
 */
export function createPassage(parts: Parts) {
  const { mode, count, holder, view, frame, stage } = parts;
  const pinned = mode === "pinned", slices = pin.perSpeakerVh * (count - 1) / 100;
  const journey = document.getElementById("journey");
  const outgoing = journey ? ["h2", "[data-journey-window]", "[data-journey-transport]"].map(part => journey.querySelector<HTMLElement>(part)) : [];
  const heads = [...view.querySelectorAll<HTMLElement>("[data-enter]")];
  const lines = [...view.querySelectorAll<HTMLElement>("[data-profile]")]
    .flatMap(profile => [...profile.querySelectorAll<HTMLElement>("[data-line]")].map((node, i) => ({ node, delay: enter.lineDelay + i * enter.lineStagger })));
  /** Document px: the section, the stretch over which the speakers change, and where the hold lets go. */
  const g = { vh: innerHeight, top: 0, bottom: 0, start: 0, end: 0, release: 0 };
  let lastY = NaN;
  let target = stage.current;
  let announced = target;
  let forced: number | undefined;
  let disposed = false;
  let anchor: number | undefined, anchorTimer: ReturnType<typeof setTimeout> | undefined;
  let bandLock: (() => void) | undefined;
  let changeLock: (() => void) | undefined;

  const positionOf = (index: number) => g.start + (count > 1 ? index / (count - 1) : 0) * (g.end - g.start);

  function measure() {
    const box = holder.getBoundingClientRect();
    g.vh = innerHeight;
    g.top = g.start = box.top + scrollY;
    g.bottom = box.bottom + scrollY;
    g.end = g.start + slices * g.vh;
    g.release = g.bottom - view.offsetHeight;
    stage.resize(frame.offsetWidth, frame.offsetHeight, parts.cell);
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
    const y = g.start + anchor * (g.end - g.start);
    anchor = undefined;
    glideTo(y, 0);
  }

  // --- speaker changes -------------------------------------------------------------------------------------------

  function show(index: number, animate: boolean) {
    target = index;
    if (!animate && (stage.changing || stage.current !== index || announced !== index)) {
      changeLock?.();
      changeLock = undefined;
      stage.set(index);
      announce(index, false);
    }
  }
  function announce(index: number, animate: boolean) {
    if (announced === index) return;
    announced = index;
    parts.onActive(index, animate);
  }
  /** Runs one change at a time and always ends on the latest target, however fast the scroll went. */
  function advance(now: number) {
    if (!stage.changing && target !== stage.current) {
      changeLock = claimAnomaly(motionPriority.interaction, () => {
        changeLock = undefined;
        if (!disposed) stage.rest();
      });
      stage.change(target, now);
      announce(target, true);
    }
    if (!stage.changing && changeLock) {
      const release = changeLock;
      changeLock = undefined;
      release();
    }
  }

  // --- entrance and exit -----------------------------------------------------------------------------------------

  /** Scrubs one element from `from` to its resting opacity, its part of the window starting `delay` late. */
  function fade(node: HTMLElement, progress: number, delay: number, from: number, transform: (left: number) => string) {
    const t = ease(clampUnit((progress - delay) / (1 - delay)));
    node.style.opacity = t < 1 ? (from + (1 - from) * t).toFixed(3) : "";
    node.style.transform = t < 1 ? transform(1 - t) : "";
  }
  const rise = (left: number) => `translateY(${(enter.shiftPx * left).toFixed(2)}px)`;

  function scrub(y: number) {
    const top = (g.top - y) / g.vh;
    const gone = through(top, exit.from, exit.to);
    for (const node of outgoing) if (node) {
      node.style.opacity = gone ? (1 - (1 - exit.opacity) * gone).toFixed(3) : "";
      node.style.transform = gone ? `translateY(${(exit.shiftPx * gone).toFixed(2)}px)` : "";
    }
    const progress = through(top, enter.from, enter.to);
    for (const node of heads) fade(node, progress, 0, enter.opacity, rise);
    for (const { node, delay } of lines) fade(node, progress, delay, enter.opacity, rise);
    fade(frame, progress, 0, enter.opacity, rise);
  }

  /** The last speaker's slice ends with the portrait breaking into its own grid, inside its frame. */
  function drawOutro(y: number) {
    const amount = pinned ? clampUnit((y - g.release) / (outro.vh / 100 * g.vh) + 1) : 0;
    if (amount > 0) {
      show(count - 1, false);
      stage.breakUp(amount);
    } else if (!stage.changing) stage.rest();
  }

  /** Which speaker this scroll position belongs to. */
  function pick(y: number) {
    if (forced !== undefined && Math.abs(y - positionOf(forced)) < 2) forced = undefined;
    const slice = clampUnit((y - g.start) / Math.max(1, g.end - g.start));
    show(forced ?? Math.min(count - 1, Math.floor(slice * count + 1e-4)), y >= g.start && y < g.bottom);
  }

  function tick() {
    if (document.hidden || disposed) return;
    const y = scrollY;
    // One position past either end is enough to settle everything there.
    const at = Math.min(g.bottom + 1, Math.max(g.top - g.vh - 1, y));
    if (at !== lastY && anchor === undefined) {
      lastY = at;
      if (mode !== "reduced") scrub(at);
      if (pinned) { pick(at); drawOutro(at); }
    }
    if (at < g.top - g.vh || at > g.bottom) { rest(); return; }
    const now = performance.now();
    advance(now);
    const idle = mode !== "reduced" && !stage.changing && at >= g.top && (!pinned || at <= g.end);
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
    if (stage.changing || target !== stage.current) show(target, false);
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
  /** Keyboard focus can reach the index while the section is not on screen. */
  function reveal() {
    if (pinned && (scrollY < g.start - 2 || scrollY > g.end + 2)) goTo(forced ?? target);
  }

  /** A page key would travel almost two speakers, so inside the hold it moves one, like a wheel gesture. */
  function pageKeys(event: KeyboardEvent) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const space = event.key === " ";
    if (!space && event.key !== "PageDown" && event.key !== "PageUp") return;
    if (event.target instanceof Element && event.target.closest(space ? "a,button,input,textarea,select,dialog" : "input,textarea,select,dialog")) return;
    if (scrollY < g.start - 2 || scrollY > g.end + 2) return;
    const next = target + (event.key === "PageUp" || space && event.shiftKey ? -1 : 1);
    if (next < 0 || next >= count) return;
    event.preventDefault();
    goTo(next);
  }

  const trigger = pinned && count > 1 ? ScrollTrigger.create({
    id: "speakers",
    trigger: holder,
    start: "top top",
    end: () => "+=" + slices * innerHeight,
    invalidateOnRefresh: true,
    snap: {
      // A small free zone around each rest point, so arriving or leaving never flicks to the next speaker.
      snapTo: (value, self) => {
        if (anchor !== undefined || forced !== undefined) return value;
        const position = value * (count - 1), base = Math.floor(position + 1e-4), part = position - base;
        return Math.min(1, (base + Number(self && self.direction < 0 ? part > .92 : part > .08)) / (count - 1));
      },
      duration: { min: snap.minDuration, max: snap.maxDuration },
      delay: snap.delay,
      ease: snap.ease,
      inertia: false,
    },
  }) : undefined;

  const unregister = pinned ? registerSectionRest(holder, () => g.start + 1) : undefined;

  const ungate = pinned && count > 1 ? registerWheelGate(createWheelSteps(count, g)) : undefined;
  if (pinned) window.addEventListener("keydown", pageKeys);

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
    reveal,
    get target() { return forced ?? target; },
    destroy() {
      disposed = true;
      gsap.ticker.remove(tick);
      ScrollTrigger.removeEventListener("refresh", settleResize);
      window.removeEventListener("resize", anchorResize);
      clearTimeout(anchorTimer);
      for (const type of ["wheel", "touchstart", "keydown"]) window.removeEventListener(type, release, true);
      window.removeEventListener("keydown", pageKeys);
      ungate?.();
      unregister?.();
      trigger?.kill();
      changeLock?.();
      releaseBand();
      for (const node of [view, frame, ...heads, ...lines.map(line => line.node), ...outgoing])
        for (const property of ["opacity", "transform"]) node?.style.removeProperty(property);
      stage.rest();
    },
  };
}
export type Passage = ReturnType<typeof createPassage>;

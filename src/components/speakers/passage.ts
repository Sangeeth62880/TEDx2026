import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { clampUnit } from "@/lib/baseline";
import { claimAnomaly, motionPriority } from "@/lib/motion";
import { glideTo, registerSectionRest } from "@/lib/scroll";
import { speakersSection as config } from "@/data/speakers";
import { BaselineGrid } from "./BaselineGrid";
import type { PortraitStage } from "./PortraitStage";

const { intro, outro, pin, snap, change, mobile } = config;
const easeInOut = gsap.parseEase("power3.inOut"), easeIn = gsap.parseEase("power2.inOut");

/** Document lengths in viewport heights. The section's and Team's CSS heights come from the same numbers. */
export const passageLengths = (count: number) => ({
  /** Journey holds its pin this much longer while the playhead leaves. */
  handoff: intro.vh * intro.detach,
  reveal: intro.vh * (1 - intro.detach),
  slices: pin.perSpeakerVh * count,
  leave: outro.vh * outro.gridOut,
  team: outro.vh * (1 - outro.gridOut) + outro.restVh,
});

export const PINNED_MEDIA = "(min-width: 48rem) and (prefers-reduced-motion: no-preference)";
export type PassageMode = "pinned" | "flow" | "reduced";

type Parts = {
  mode: PassageMode;
  count: number;
  holder: HTMLElement;
  view: HTMLElement;
  frame: HTMLElement;
  line: HTMLElement;
  glow: HTMLElement;
  flag: HTMLElement;
  grid: HTMLCanvasElement;
  stage: PortraitStage;
  cell: number;
  /** The name index follows the portrait at the midpoint of a change. */
  onActive: (index: number) => void;
  /** Scrolling moved while a panel held the section. */
  onEscape: () => void;
};

type Text = { node: HTMLElement; top: number; from: number; to: number; last: number };

/**
 * One controller for Journey → Speakers → Team. Every value is a function of the scroll position, so both transitions
 * reverse exactly, and frames only read geometry cached on ScrollTrigger refresh.
 */
export function createPassage(parts: Parts) {
  const { mode, count, holder, view, frame, line, glow, flag, stage } = parts;
  const pinned = mode === "pinned";
  const lengths = passageLengths(count);
  const grid = new BaselineGrid(parts.grid);
  const journey = document.getElementById("journey");
  const team = document.getElementById("team");
  const teamHold = team?.closest<HTMLElement>("[data-team-hold]") ?? null;
  const cards = journey ? [journey.querySelector<HTMLElement>("h2"), journey.querySelector<HTMLElement>("[data-journey-window]")] : [];
  const ruler = journey?.querySelector<HTMLElement>("[data-journey-transport]") ?? null;
  const dock = journey?.querySelector<HTMLElement>("#ruler-dock") ?? null;
  const head = dock?.querySelector<HTMLElement>("[data-journey-head]") ?? null;
  const lastYear = flag.dataset.year ?? "";
  const g = {
    vh: innerHeight, vw: 0, gutter: 0, top: 0, height: 0, introStart: 0, introEnd: 0, outroStart: 0, outroEnd: 0, end: 0,
    stage: { x: 0, y: 0, width: 0, height: 0 }, team: 0,
    head: { x: 0, end: 0, y: 0, height: 35 }, flag: { width: 0, height: 0 },
  };
  let texts: Text[] = [];
  let lastY = NaN;
  let target = stage.current;
  let shownName = target;
  let forced: number | undefined;
  let held = false, heldAt = 0;
  let disposed = false;
  let anchor: number | undefined, anchorTimer: ReturnType<typeof setTimeout> | undefined;
  let bandLock: (() => void) | undefined;
  let changeLock: (() => void) | undefined;
  let entering: { start: number; from: number } | undefined, entered = mode === "pinned";
  let wiping: number | undefined, wiped = mode === "pinned";

  const positionOf = (index: number) => g.introEnd + (count > 1 ? index / (count - 1) : 0) * (g.outroStart - g.introEnd);

  function measure() {
    // Measure the resting layout. The next tick writes the scrubbed styles back.
    for (const node of [...cards, ruler]) node?.style.removeProperty("transform");
    const y = scrollY, vh = innerHeight;
    const holderBox = holder.getBoundingClientRect(), viewBox = view.getBoundingClientRect(), frameBox = frame.getBoundingClientRect();
    g.vh = vh;
    g.vw = document.documentElement.clientWidth;
    g.top = holderBox.top + y;
    g.height = viewBox.height;
    g.introStart = g.top - lengths.handoff / 100 * vh;
    g.introEnd = g.top + lengths.reveal / 100 * vh;
    g.outroStart = g.introEnd + lengths.slices / 100 * vh;
    g.outroEnd = g.outroStart + outro.vh / 100 * vh;
    g.end = pinned ? g.outroEnd + outro.restVh / 100 * vh : holderBox.bottom + y;
    g.stage = { x: frameBox.left, y: frameBox.top - viewBox.top, width: frameBox.width, height: frameBox.height };
    g.team = teamHold ? teamHold.getBoundingClientRect().top + y : Infinity;
    const names = [...view.querySelectorAll<HTMLElement>("[data-speaker-item]")];
    texts = [...view.querySelectorAll<HTMLElement>("[data-scan]")].map(node => {
      // Outro order: the index clears from its last name up, then the caption, then the label and headline.
      const index = names.indexOf(node);
      const from = index >= 0 ? (names.length - 1 - index) / names.length * .55 : node.dataset.scan === "late" ? .5 : .1;
      return { node, top: node.getBoundingClientRect().top - viewBox.top, from, to: from + (index >= 0 ? .35 : .45), last: -1 };
    });
    stage.resize(frameBox.width, frameBox.height, parts.cell);
    if (pinned && journey && dock && ruler && head) {
      const journeyBox = journey.getBoundingClientRect(), dockBox = dock.getBoundingClientRect(), rulerBox = ruler.getBoundingClientRect();
      const headBox = head.getBoundingClientRect();
      g.head = { x: dockBox.right + headBox.width / 2, end: rulerBox.right - 1, y: headBox.top - journeyBox.top, height: headBox.height };
      g.flag = { width: flag.offsetWidth, height: flag.offsetHeight };
    }
    if (mode !== "reduced") {
      const teamBox = team?.getBoundingClientRect();
      const tiles = pinned && team && teamBox ? Array.from(team.querySelectorAll<HTMLElement>("[data-team-item]"), node => {
        const box = node.getBoundingClientRect();
        return { x: box.left, y: box.top - teamBox.top, width: box.width, height: box.height };
      }) : [];
      grid.layout(g.vw, vh, { ...g.stage, cellWidth: stage.cellWidth, cellHeight: stage.cellHeight }, tiles);
    }
    lastY = NaN;
    if (anchor === undefined) return;
    const place = g.introEnd + anchor * (g.outroStart - g.introEnd);
    glideTo(place, 0);
    heldAt = place;
  }
  /** Lengths follow the viewport height, so a resize inside the section keeps the speaker rather than the pixel. */
  function anchorResize() {
    if (anchor === undefined && lastY >= g.introEnd && lastY <= g.outroStart) anchor = (lastY - g.introEnd) / (g.outroStart - g.introEnd);
    clearTimeout(anchorTimer);
    // ScrollTrigger skips its refresh for some small height changes.
    anchorTimer = setTimeout(settleResize, 600);
  }
  /** Runs once Journey's pin has its new length; any earlier measure still sees the old one. */
  function settleResize() {
    clearTimeout(anchorTimer);
    measure();
    anchor = undefined;
  }

  // --- speaker changes -------------------------------------------------------------------------------------------

  function show(index: number, animate: boolean) {
    target = index;
    if (!animate && (stage.changing || stage.current !== index || shownName !== index)) {
      changeLock?.();
      changeLock = undefined;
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
    if (!stage.changing && target !== stage.current) {
      changeLock = claimAnomaly(motionPriority.interaction, () => {
        changeLock = undefined;
        if (!disposed) { stage.rest(); rename(stage.current); }
      });
      stage.change(target, now);
    }
    if (stage.changing) {
      if (stage.progress(now) >= .5) rename(stage.current);
    } else if (changeLock) {
      const release = changeLock;
      changeLock = undefined;
      release();
    }
  }

  // --- the red line ----------------------------------------------------------------------------------------------

  let lineShown = false;
  function setLine(visible: boolean) {
    if (visible === lineShown) return;
    lineShown = visible;
    line.hidden = glow.hidden = !visible;
  }
  function placeLine(x: number, y: number, length: number, angle: number, opacity: number, weight = 1) {
    setLine(opacity > 0);
    line.style.transform = `translate3d(${x - g.vw / 2}px, ${y}px, 0) rotate(${angle}deg) scale(${length / g.vw}, ${weight})`;
    line.style.opacity = String(opacity);
    glow.style.opacity = angle === 0 ? String(.3 * opacity) : "0";
    // The glow trails just behind the line.
    if (angle === 0) glow.style.transform = `translate3d(0, ${y - 3}px, 0)`;
  }
  function paintText(scan: number, leave: number) {
    for (const text of texts) {
      const value = clampUnit((scan - text.top) / intro.textFadePx) * (1 - clampUnit((leave - text.from) / (text.to - text.from)));
      if (value === text.last) continue;
      text.last = value;
      text.node.style.opacity = value === 1 ? "" : value.toFixed(3);
    }
  }

  // --- Journey → Speakers ----------------------------------------------------------------------------------------

  function drawIntro(p: number) {
    const active = p > 0 && p < 1;
    const out = clampUnit(p / intro.playheadOut), turn = clampUnit((p - intro.playheadOut) / (intro.detach - intro.playheadOut));
    const sweep = clampUnit((p - intro.detach) / (1 - intro.detach));
    journey?.toggleAttribute("data-handoff", active);
    cards.forEach((node, i) => lift(node, (out - i * .1) / .55));
    lift(ruler, (out - .4) / .6);
    flag.hidden = !active || turn > .35;
    if (!active) { setLine(false); }
    else if (p < intro.detach) {
      const move = easeInOut(turn), stretch = easeIn(clampUnit((turn - .35) / .65));
      const x = g.head.x + out * (g.head.end - g.head.x), y = g.head.y + g.head.height / 2;
      placeLine(x + move * (g.vw / 2 - x), y * (1 - move), g.head.height + stretch * (g.vw - g.head.height), 90 * (1 - move), 1, 2 - out);
      if (!flag.hidden) {
        const label = out > intro.flagAt ? intro.flag : `${lastYear}:00`;
        if (flag.textContent !== label) flag.textContent = label;
        flag.style.transform = `translate3d(${x - 1 - out * (g.flag.width - 2)}px, ${g.head.y - g.flag.height}px, 0)`;
        flag.style.opacity = String(1 - turn / .35);
      }
    } else placeLine(g.vw / 2, Math.min(1, sweep / intro.lineFadeFrom) * g.vh, g.vw, 0, 1 - clampUnit((sweep - intro.lineFadeFrom) / (1 - intro.lineFadeFrom)));
    return sweep;
  }
  function lift(node: HTMLElement | null | undefined, amount: number) {
    if (!node) return;
    const t = clampUnit(amount);
    node.style.opacity = t ? String(1 - t) : "";
    node.style.transform = t ? `translateY(${-intro.liftPx * t}px)` : "";
  }
  /** Reveals everything above `scan` (section space) and resolves the portrait rows the line has passed. */
  function reveal(scan: number, limit: number) {
    const done = scan >= limit;
    view.style.clipPath = done ? "" : `inset(0 -100vw ${Math.max(0, g.height - scan)}px)`;
    if (done) return;
    const bottom = g.stage.y + g.stage.height;
    stage.scan(scan - g.stage.y, Math.max(1, Math.min(intro.trailPx, limit - bottom)));
  }

  // --- Speakers → Team -------------------------------------------------------------------------------------------

  function drawOutro(o: number) {
    const leave = clampUnit(o / outro.textOut), spread = clampUnit((o - outro.textOut) / (outro.gridOut - outro.textOut));
    const arrive = clampUnit((o - outro.gridOut) / (1 - outro.gridOut));
    if (teamHold) {
      const hidden = o < outro.gridOut;
      teamHold.style.opacity = hidden ? "0" : "";
      teamHold.style.pointerEvents = hidden ? "none" : "";
    }
    frame.style.setProperty("--corners", String(1 - clampUnit(spread / .4)));
    if (spread <= 0) grid.hide();
    else {
      const handover = clampUnit((spread - .5) / .15);
      stage.breakUp(clampUnit(spread / .5), 1 - handover);
      if (o >= 1) grid.hide();
      else if (arrive > 0) grid.resolve(arrive);
      else grid.spread(clampUnit((spread - .5) / .5), handover);
    }
    return { leave, broken: spread > 0 };
  }

  // --- frame -----------------------------------------------------------------------------------------------------

  function scrub(y: number) {
    const p = clampUnit((y - g.introStart) / (g.introEnd - g.introStart));
    const o = clampUnit((y - g.outroStart) / (g.outroEnd - g.outroStart));
    const slice = clampUnit((y - g.introEnd) / Math.max(1, g.outroStart - g.introEnd));
    if (forced !== undefined && Math.abs(y - positionOf(forced)) < 2) forced = undefined;
    show(forced ?? Math.min(count - 1, Math.floor(slice * count + 1e-4)), p >= 1 && o < outro.textOut);
    const sweep = drawIntro(p);
    const limit = g.vh + intro.trailPx;
    // The line meets the bottom edge at lineFadeFrom; the rest carries the last rows home.
    const scan = p >= 1 ? limit : sweep <= intro.lineFadeFrom ? sweep / intro.lineFadeFrom * g.vh
      : g.vh + (sweep - intro.lineFadeFrom) / (1 - intro.lineFadeFrom) * intro.trailPx;
    const { leave, broken } = drawOutro(o);
    reveal(scan, limit);
    paintText(scan, leave);
    if (p >= 1 && !broken && !stage.changing) stage.rest();
    view.style.pointerEvents = o > outro.textOut ? "none" : "";
  }

  function flow(now: number, y: number) {
    if (!entered && g.top - y < g.vh * .65) {
      entered = true;
      entering = { start: now, from: Math.max(0, y - g.top) };
    }
    if (entering) {
      const t = clampUnit((now - entering.start) / mobile.introMs);
      // Start at the part of the section already on screen.
      const limit = Math.max(g.height, entering.from + g.vh) + intro.trailPx;
      const scan = entering.from + easeIn(t) * (Math.min(limit, entering.from + g.vh * 1.15) - entering.from);
      reveal(t >= 1 ? limit : scan, limit);
      paintText(t >= 1 ? Infinity : scan, 0);
      placeLine(g.vw / 2, g.top - y + scan, g.vw, 0, t >= 1 ? 0 : 1);
      if (t >= 1) { entering = undefined; stage.rest(); }
    }
    if (!wiped && teamHold && g.team - y < g.vh * .7) {
      wiped = true;
      wiping = now;
      teamHold.style.opacity = "";
    }
    if (wiping !== undefined) {
      const t = clampUnit((now - wiping) / mobile.outroMs);
      if (t >= 1) { wiping = undefined; grid.hide(); }
      else grid.wipe(t, g.team - y);
    }
  }

  function tick() {
    if (document.hidden || disposed) return;
    const y = scrollY;
    if (held && anchor === undefined && Math.abs(y - heldAt) > 4) { held = false; parts.onEscape(); }
    if (pinned) {
      const at = Math.min(g.end + 1, Math.max(g.introStart - 1, y));
      if (at !== lastY && anchor === undefined) { lastY = at; scrub(at); }
      if (at < g.introStart || at > g.outroEnd) { rest(); return; }
    } else {
      const now = performance.now();
      if (mode === "flow") flow(now, y);
      else if (g.top - y < g.vh * .8) {
        view.style.opacity = "";
        if (teamHold && g.team - y < g.vh * .8) teamHold.style.opacity = "";
      }
      if (y + g.vh < g.top || y > g.end) { rest(); return; }
    }
    const now = performance.now();
    advance(now);
    const idle = mode !== "reduced" && !stage.changing && !held && (pinned ? lastY >= g.introEnd && lastY <= g.outroStart : entered && !entering);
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
    if (stage.changing || target !== stage.current) { stage.rest(); show(target, false); stage.set(target); rename(target); }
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
    start: () => holder.getBoundingClientRect().top + scrollY + lengths.reveal / 100 * innerHeight,
    end: () => "+=" + lengths.slices / 100 * innerHeight,
    invalidateOnRefresh: true,
    snap: count > 1 ? {
      // A small free zone around each rest point, so leaving the intro or the outro never flicks to the next speaker.
      snapTo: (value, self) => {
        if (held || forced !== undefined) return value;
        const position = value * (count - 1), base = Math.floor(position + 1e-4), part = position - base;
        return Math.min(1, (base + Number(self && self.direction < 0 ? part > .92 : part > .08)) / (count - 1));
      },
      duration: { min: snap.minDuration, max: snap.maxDuration },
      delay: snap.delay,
      ease: snap.ease,
      inertia: false,
    } : undefined,
  }) : undefined;

  const unregister = pinned ? [
    registerSectionRest(holder, () => g.introEnd + 1),
    ...(team ? [registerSectionRest(team, () => g.outroEnd + 1)] : []),
  ] : [];

  if (mode === "flow") {
    view.style.clipPath = "inset(0 -100vw 100%)";
    if (teamHold) teamHold.style.opacity = "0";
  } else if (mode === "reduced") {
    view.style.opacity = "0";
    if (teamHold) teamHold.style.opacity = "0";
    for (const node of [view, teamHold]) if (node) node.style.transition = `opacity ${change.crossfadeMs}ms linear`;
  }
  measure();
  ScrollTrigger.addEventListener("refresh", settleResize);
  if (pinned) window.addEventListener("resize", anchorResize);
  // Capture, so a key that starts a jump clears the previous one before its own handler runs.
  for (const type of ["wheel", "touchstart", "keydown"]) window.addEventListener(type, release, { passive: true, capture: true });
  // Tabbing into Team brings it out of the transition.
  const focusTeam = (event: FocusEvent) => {
    if (pinned && scrollY < g.outroEnd && event.target instanceof Element && event.target.matches(":focus-visible")) glideTo(g.outroEnd + 1, config.jump.duration);
  };
  teamHold?.addEventListener("focusin", focusTeam);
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
      teamHold?.removeEventListener("focusin", focusTeam);
      unregister.forEach(off => off());
      trigger?.kill();
      changeLock?.();
      releaseBand();
      grid.hide();
      setLine(false);
      flag.hidden = true;
      journey?.removeAttribute("data-handoff");
      for (const node of [view, teamHold, ruler, ...cards, ...texts.map(text => text.node)])
        for (const property of ["opacity", "transform", "clip-path", "pointer-events", "transition"]) node?.style.removeProperty(property);
      frame.style.removeProperty("--corners");
      stage.rest();
    },
  };
}
export type Passage = ReturnType<typeof createPassage>;

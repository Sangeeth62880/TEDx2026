"use client";

import { createPortal } from "react-dom";
import { useLayoutEffect, useRef, type CSSProperties } from "react";
import gsap from "gsap";
import { siteCopy, tba } from "@/content/content";
import { erodeCells, radialCellPath } from "@/lib/erodeCells";
import { useReducedMotion } from "@/lib/motion";
import { lockScroll, navigationEase, nextFrame } from "@/lib/scroll";
import type { TeamRoster } from "@/lib/teamRoster";
import { Corners } from "./global/Cursor";
import { TeamPortrait } from "./TeamPortrait";
import { useTeamLens, type TeamTravel } from "./useTeamLens";
import styles from "./team.module.css";

export type TeamOpening = { index: number; x: number; y: number; scroll: number; opener: HTMLElement | null };
export const teamCount = (current: number, total: number) =>
  [current + 1, total].map(value => String(value).padStart(2, "0")).join(" / ");
const clamp = (value: number, max: number) => Math.max(0, Math.min(value, max));

export function TeamPath({ roster, opening, closing, close, finish, setHash }: {
  roster: TeamRoster; opening: TeamOpening; closing: boolean; close: () => void;
  finish: () => void; setHash: (index: number) => void;
}) {
  const dialog = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const dismiss = useRef<HTMLButtonElement>(null);
  const movement = useRef<TeamTravel>({ x: 0, mobile: false });
  const navigate = useRef<(direction: number) => void>(undefined);
  const cells = useRef<{ width: number; height: number; rows: ReturnType<typeof erodeCells> }>(undefined);
  const fraction = useRef({ value: 0 });
  const reduced = useReducedMotion();
  useTeamLens(view, track, canvas, reduced, movement.current);

  useLayoutEffect(() => {
    const unlock = lockScroll();
    const page = Array.from(document.querySelectorAll<HTMLElement>("body > main, body > header"));
    const oldInert = page.map(node => node.inert);
    page.forEach(node => { node.inert = true; });
    dismiss.current?.focus({ preventScroll: true });
    return () => {
      page.forEach((node, i) => { node.inert = oldInert[i]; });
      unlock();
      window.scrollTo({ top: opening.scroll, behavior: "instant" });
      queueMicrotask(() => {
        if (opening.opener?.isConnected) opening.opener.focus({ preventScroll: true });
        window.dispatchEvent(new Event("team:resume"));
      });
    };
  }, [opening]);

  useLayoutEffect(() => {
    const root = dialog.current!, windowRail = rail.current!, path = track.current!;
    const motion = movement.current;
    const cards = Array.from(path.querySelectorAll<HTMLElement>("[data-team-node]"));
    const ticks = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-team-jump]"));
    const head = path.querySelector<HTMLElement>("[data-team-head]")!;
    const line = path.querySelector<SVGLineElement>("[data-team-line]")!;
    const counter = root.querySelector<HTMLElement>("[data-team-count]")!;
    const previousButton = root.querySelector<HTMLButtonElement>("[data-team-prev]")!;
    const nextButton = root.querySelector<HTMLButtonElement>("[data-team-next]")!;
    const mobile = matchMedia("(max-width: 47.99rem)");
    const scrollPosition = { x: 0 };
    let step = 0, width = 0, first = 0, max = 0, active = opening.index;
    let marked = -1, passed = -1, target = 0;
    let animation: gsap.core.Tween | undefined;
    let gesture: { id: number; x: number; start: number; last: number; time: number; speed: number } | undefined;

    function paint(x: number) {
      x = clamp(x, max);
      motion.x = x;
      const place = step ? x / step : 0;
      const current = clamp(Math.round(place), cards.length - 1);
      const nextPassed = Math.min(cards.length - 1, Math.floor(place + .012));
      if (nextPassed !== passed) {
        for (let i = Math.max(0, Math.min(passed, nextPassed) + 1); i <= Math.max(passed, nextPassed); i++) {
          cards[i].toggleAttribute("data-passed", i <= nextPassed);
        }
        passed = nextPassed;
      }
      if (!motion.mobile) {
        path.style.transform = `translateX(${-x}px)`;
      }
      const headX = first + x;
      head.style.transform = `translateX(${headX - 3.5}px)`;
      line.setAttribute("stroke-dashoffset", String(1 - headX / (max + width || 1)));
      if (current !== marked) {
        if (marked >= 0) ticks[marked].removeAttribute("aria-current");
        ticks[current]?.setAttribute("aria-current", "true");
        counter.textContent = teamCount(current, cards.length);
        previousButton.disabled = current === 0;
        nextButton.disabled = current === cards.length - 1;
        root.dataset.member = String(current);
        active = marked = current;
        setHash(current);
      }
      motion.wake?.();
    }

    function resize() {
      const index = active;
      animation?.kill();
      motion.mobile = mobile.matches;
      width = windowRail.clientWidth;
      step = cards[0]?.getBoundingClientRect().width ?? 0;
      max = Math.max(0, step * (cards.length - 1));
      first = width / 2;
      target = scrollPosition.x = clamp(step * index, max);
      if (motion.mobile) {
        path.style.removeProperty("transform");
        windowRail.scrollTo({ left: target, behavior: "instant" });
        paint(windowRail.scrollLeft);
      } else {
        windowRail.scrollLeft = 0;
        paint(target);
      }
    }
    function move(x: number, duration: number) {
      target = clamp(x, max);
      animation?.kill();
      if (motion.mobile) {
        windowRail.scrollTo({ left: target, behavior: reduced ? "instant" : "smooth" });
      } else if (reduced || duration === 0) {
        scrollPosition.x = target;
        paint(target);
      } else {
        animation = gsap.to(scrollPosition, {
          x: target, ease: navigationEase, duration,
          onUpdate: () => paint(scrollPosition.x),
        });
      }
    }
    function jump(direction: number) {
      const destination = Math.round(target / (step || 1)) + direction;
      move(destination * step, .6);
    }
    navigate.current = jump;
    function wheel(event: WheelEvent) {
      if (motion.mobile || event.ctrlKey) return;
      event.preventDefault();
      const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? width : 1;
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      move(target + delta * units, .42);
    }
    function onNativeScroll() {
      if (!motion.mobile) return;
      target = windowRail.scrollLeft;
      paint(target);
    }
    function down(event: PointerEvent) {
      if (motion.mobile || event.button !== 0 || !event.isPrimary) return;
      event.preventDefault();
      animation?.kill();
      gesture = { id: event.pointerId, x: event.clientX, start: motion.x, last: event.clientX, time: event.timeStamp, speed: 0 };
      windowRail.setPointerCapture(event.pointerId);
      root.dataset.dragging = "";
    }
    function drag(event: PointerEvent) {
      if (!gesture || event.pointerId !== gesture.id) return;
      const delta = event.clientX - gesture.last;
      gesture.speed = (gesture.speed + delta / Math.max(1, event.timeStamp - gesture.time)) / 2;
      gesture.last = event.clientX;
      gesture.time = event.timeStamp;
      move(gesture.start + gesture.x - event.clientX, 0);
    }
    function release(event: PointerEvent) {
      if (!gesture || event.pointerId !== gesture.id) return;
      const speed = event.timeStamp - gesture.time < 90 ? gesture.speed : 0;
      gesture = undefined;
      delete root.dataset.dragging;
      move(motion.x - Math.max(-step * 2, Math.min(step * 2, speed * 220)), .6);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Tab") {
        const controls = Array.from(root.querySelectorAll<HTMLButtonElement>("button:not([disabled])"))
          .filter(button => button.getClientRects().length && button.tabIndex >= 0);
        const first = controls[0], last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
        return;
      }
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      switch (event.key) {
        case "Escape": close(); break;
        case "ArrowLeft": jump(-1); break;
        case "ArrowRight": jump(1); break;
        case "PageUp": jump(-Math.max(1, Math.floor(width / (step || 1)))); break;
        case "PageDown": jump(Math.max(1, Math.floor(width / (step || 1)))); break;
        case "Home": move(0, .6); break;
        case "End": move(max, .6); break;
        default: return;
      }
      event.preventDefault();
    }
    function onJump(event: MouseEvent) {
      const button = event.currentTarget as HTMLButtonElement;
      move(Number(button.dataset.teamJump) * step, .6);
    }
    function retainFocus(event: FocusEvent) {
      if (event.target instanceof Node && !root.contains(event.target)) dismiss.current?.focus({ preventScroll: true });
    }

    const size = new ResizeObserver(resize);
    size.observe(windowRail);
    root.addEventListener("wheel", wheel, { passive: false });
    document.addEventListener("keydown", onKey);
    document.addEventListener("focusin", retainFocus);
    windowRail.addEventListener("scroll", onNativeScroll, { passive: true });
    windowRail.addEventListener("pointerdown", down);
    windowRail.addEventListener("pointermove", drag);
    windowRail.addEventListener("pointerup", release);
    windowRail.addEventListener("lostpointercapture", release);
    ticks.forEach(tick => tick.addEventListener("click", onJump));
    resize();
    return () => {
      animation?.kill();
      size.disconnect();
      root.removeEventListener("wheel", wheel);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", retainFocus);
      windowRail.removeEventListener("scroll", onNativeScroll);
      windowRail.removeEventListener("pointerdown", down);
      windowRail.removeEventListener("pointermove", drag);
      windowRail.removeEventListener("pointerup", release);
      windowRail.removeEventListener("lostpointercapture", release);
      ticks.forEach(tick => tick.removeEventListener("click", onJump));
      navigate.current = undefined;
    };
  }, [opening, roster, setHash, close, reduced]);

  useLayoutEffect(() => {
    const root = dialog.current!;
    const state = fraction.current;
    const width = root.clientWidth, height = root.clientHeight;
    if (!reduced && (cells.current?.width !== width || cells.current.height !== height)) {
      cells.current = { width, height, rows: erodeCells(width, height, clamp(opening.x, width), clamp(opening.y, height), 12, .92, .08) };
    }
    if (reduced) root.style.removeProperty("clip-path");
    else root.style.removeProperty("opacity");
    const rows = cells.current?.rows ?? [];
    let painted = -1;
    function paint() {
      if (reduced) {
        root.style.opacity = String(state.value);
        return;
      }
      const index = Math.floor(state.value * 20);
      if (index === painted) return;
      painted = index;
      root.style.clipPath = index >= 20 ? "none" : radialCellPath(rows, index / 20);
    }
    root.dataset.wipe = closing ? "closing" : "opening";
    paint();
    const from = state.value, to = closing ? 0 : 1;
    const duration = reduced ? 200 : closing ? 500 : 470;
    const start = performance.now();
    let queued: (() => void) | undefined;
    function render(now: number) {
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      state.value = from + (to - from) * t;
      paint();
      if (t < 1) {
        queued = nextFrame(render);
      } else settle();
    }
    let settled = false;
    function settle() {
      if (settled) return;
      settled = true;
      clearTimeout(budget);
      queued?.();
      state.value = to;
      paint();
      delete root.dataset.wipe;
      if (closing) finish();
      else movement.current.wake?.();
    }
    const budget = window.setTimeout(settle, duration + 24);
    queued = nextFrame(render);
    return () => { clearTimeout(budget); queued?.(); };
  }, [closing, finish, opening, reduced]);

  return createPortal(
    <div ref={dialog} className={styles.overlay} data-team-overlay role="dialog" aria-modal="true" aria-label={siteCopy.navigation.team} data-lenis-prevent>
      <div className={styles.overlayHeader}>
        <span className="label">{siteCopy.observers}</span>
        <output data-team-count className={styles.counter} aria-live="polite">{teamCount(opening.index, roster.length)}</output>
        <button ref={dismiss} className={styles.close} type="button" onClick={close}>
          {siteCopy.teamClose}<span className={styles.focus} aria-hidden="true"><Corners /></span>
        </button>
      </div>
      <div ref={view} className={styles.pathView}>
        <div ref={rail} className={styles.pathRail} data-team-rail>
          <div ref={track} className={styles.track} style={{ "--intervals": roster.length - 1 } as CSSProperties}>
            <svg className={styles.path} aria-hidden="true">
              <line x1="0" x2="100%" y1="50%" y2="50%" />
              <line className={styles.drawn} x1="0" x2="100%" y1="50%" y2="50%" pathLength="1" data-team-line />
            </svg>
            <i aria-hidden="true" className={styles.head} data-team-head />
            <ol className={styles.nodes} role="list">
              {roster.map(({ member, group, slug }) => <li className={styles.node} key={slug} data-team-node>
                <i className={styles.stem} aria-hidden="true" /><i className={styles.tick} aria-hidden="true" />
                {group && <span className={styles.group} aria-hidden="true">{group}</span>}
                <figure data-team-item>
                  <TeamPortrait member={member} sizes="(max-width: 47.99rem) 45vw, 22vw" />
                  <figcaption><span>{tba(member.name)}</span><small>{tba(member.role)}</small></figcaption>
                </figure>
              </li>)}
            </ol>
          </div>
        </div>
        {!reduced && <canvas ref={canvas} aria-hidden="true" data-team-lens="overlay" hidden />}
      </div>
      <div className={styles.overlayFooter}>
        <button data-team-prev type="button" onClick={() => navigate.current?.(-1)}>{siteCopy.teamPrevious}</button>
        <div className={styles.minimap}>{roster.map(({ member, slug }, i) =>
          <button key={slug} type="button" data-team-jump={i} aria-label={tba(member.name)}><span /></button>
        )}</div>
        <button data-team-next type="button" onClick={() => navigate.current?.(1)}>{siteCopy.teamNext}</button>
      </div>
    </div>, document.body,
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { canHoverWithMotion, hasActiveAnomaly } from "@/lib/motion";
import { siteCopy } from "@/content/content";
import { teamCursor } from "@/lib/teamCursor";
import { observer } from "@/lib/observer";
import styles from "./global.module.css";

const particleLimit = 24;
const particleLife = 600;

export function Corners() {
  return <><span /><span /><span /><span /></>;
}

export function Cursor() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const query = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    const sync = () => setEnabled(query.matches);
    query.addEventListener("change", sync);
    sync();
    return () => query.removeEventListener("change", sync);
  }, []);
  return enabled ? <CursorOverlay /> : null;
}

function CursorOverlay() {
  const mark = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const crosshair = mark.current!;
    const brackets = frame.current!;
    const drag = crosshair.querySelector<HTMLElement>("[data-cursor-hint]")!;
    const caption = label.current!;
    const surface = canvas.current!;
    const ctx = surface.getContext("2d");
    const root = document.documentElement;
    const dust = Array.from({ length: particleLimit }, () => ({ x: 0, y: 0, birth: -Infinity, size: 1, dx: 0 }));
    const rect = { x: 0, y: 0, width: 9, height: 9 };
    let target: HTMLElement | null = null;
    let tween: gsap.core.Tween | undefined;
    let lastBirth = -Infinity;
    let nextGrain = 0;
    let painted = false;
    let active = false;
    let oldLeft = 0, oldTop = 0, oldWidth = 0, oldHeight = 0;
    let dirtyTarget = true;
    let focusedText = false;
    let hover: Element | null = null;
    let lastX = -1;
    let lastY = -1;
    let hoveredX = -1;
    let hoveredY = -1;
    let previousScroll = -1;
    let insideObserverScene = false;

    const color = "#EDECE7";
    const resize = () => { dirtyTarget = true; };

    function clearTrail() {
      if (!painted) return;
      ctx?.clearRect(0, 0, oldWidth, oldHeight);
      dust.forEach(grain => { grain.birth = -Infinity; });
      painted = false;
      surface.hidden = true;
    }

    function paintTrail(now: number, emit: boolean, x: number, y: number) {
      if (!ctx || (!painted && !emit)) return;
      if (emit && now - lastBirth >= 16) {
        const grain = dust[nextGrain];
        grain.x = x + (Math.random() - .5) * 4;
        grain.y = y + (Math.random() - .5) * 4;
        grain.dx = (Math.random() - .5) * 9;
        grain.size = Math.random() > .84 ? 2 : 1;
        grain.birth = now;
        nextGrain = (nextGrain + 1) % particleLimit;
        lastBirth = now;
      }
      let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
      for (const grain of dust) {
        if (now - grain.birth >= particleLife) continue;
        left = Math.min(left, grain.x - 6);
        top = Math.min(top, grain.y - 1);
        right = Math.max(right, grain.x + 7);
        bottom = Math.max(bottom, grain.y + 9);
      }
      if (!Number.isFinite(left)) { clearTrail(); return; }
      left = Math.floor(left); top = Math.floor(top);
      const width = Math.ceil(right) - left, height = Math.ceil(bottom) - top;
      if (width > 256 || height > 256) { clearTrail(); return; }
      if (surface.width !== width) surface.width = width;
      if (surface.height !== height) surface.height = height;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = color;
      for (const grain of dust) {
        const lifetime = (now - grain.birth) / particleLife;
        if (lifetime >= 1) continue;
        ctx.globalAlpha = (1 - lifetime) * .66;
        ctx.fillRect(Math.round(grain.x + lifetime * grain.dx - left),
          Math.round(grain.y + lifetime * 6 - top), grain.size, grain.size);
      }
      if (oldLeft !== left || oldTop !== top) surface.style.transform = `translate3d(${left}px, ${top}px, 0)`;
      oldLeft = left; oldTop = top; oldWidth = width; oldHeight = height;
      painted = true;
      surface.hidden = false;
    }

    function setActive(value: boolean) {
      if (value === active) return;
      active = value;
      root.toggleAttribute("data-observer-cursor", value);
      if (value) return;
      crosshair.hidden = true;
      brackets.hidden = true;
      target = null;
      hoveredX = -1;
      lastX = lastY = -1;
      tween?.kill();
      clearTrail();
    }

    let fineMotion = canHoverWithMotion();
    const fineMedia = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reducedMedia = window.matchMedia("(prefers-reduced-motion: reduce)");
    function updateCapability() {
      fineMotion = canHoverWithMotion();
      if (!fineMotion) setActive(false);
    }

    function hit(event: PointerEvent) {
      const element = event.target instanceof Element ? event.target : null;
      if (hover !== element) {
        hover = element;
        dirtyTarget = true;
      }
    }
    function update(time: number) {
      const pointer = observer.getPointer();
      if (dirtyTarget) focusedText = Boolean(hover?.closest("input, textarea, select, [contenteditable]:not([contenteditable=false])"));
      setActive(fineMotion && pointer.active && pointer.type !== "touch" && !focusedText && !root.hasAttribute("data-ticket-lock") && !root.hasAttribute("data-ticket-boot"));
      if (!active) return;

      const { x, y } = pointer;
      const moved = lastX !== x || lastY !== y;
      if (moved) crosshair.style.transform = `translate3d(${x - 4.5}px, ${y - 4.5}px, 0)`;
      const scrolled = previousScroll !== window.scrollY;
      const teamHit = teamCursor.overlay?.(x, y) ??
        (hover?.closest("[data-site-header]") ? undefined : teamCursor.wall?.(x, y));
      const hint = teamHit?.hint ?? "";
      if (drag.textContent !== hint) drag.textContent = hint;
      if (teamHit || dirtyTarget || pointer.x !== hoveredX || pointer.y !== hoveredY || scrolled || (target && !target.isConnected)) {
        hoveredX = pointer.x;
        hoveredY = pointer.y;
        previousScroll = window.scrollY;
        if (scrolled && !teamHit) hover = document.elementFromPoint(x, y);
        const hovered = teamHit ? null : hover;
        const next = teamHit ? teamHit.target : hovered?.closest<HTMLElement>('[data-cursor="link"], [data-cursor="media"]') ?? null;
        insideObserverScene = Boolean(teamHit || hovered?.closest("#hero, #about"));
        if (next === target && target && (teamHit || scrolled || dirtyTarget) && !tween?.isActive()) {
          const bounds = teamHit?.rect ?? target.getBoundingClientRect();
          Object.assign(rect, { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height });
        }
        dirtyTarget = false;
        if (next !== target || crosshair.hidden === brackets.hidden) {
          tween?.kill();
          if (next) {
            if (!target) Object.assign(rect, { x: x - 4.5, y: y - 4.5, width: 9, height: 9 });
            const bounds = teamHit?.rect ?? next.getBoundingClientRect();
            tween = gsap.to(rect, {
              x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height,
              duration: .35, ease: "expo.out", onComplete: resize,
            });
          }
          target = next;
          crosshair.hidden = !!target;
          brackets.hidden = !target;
          const media = target?.dataset.cursor === "media";
          brackets.dataset.lock = media ? "media" : "link";
          caption.textContent = media ? target?.dataset.cursorLabel ?? "" : "";
        }
      }

      if (target) {
        brackets.style.transform = `translate3d(${rect.x}px, ${rect.y}px, 0)`;
        brackets.style.setProperty("--lock-width", `${rect.width}px`);
        brackets.style.setProperty("--lock-height", `${rect.height}px`);
        // The label travels with the pointer. On the bracket corner it landed inside the fixed header.
        caption.style.transform = `translate(${x - rect.x}px, ${y - rect.y}px) translate(${x > innerWidth - 96 ? "calc(-100% - .85rem)" : ".85rem"}, ${y > innerHeight - 48 ? "calc(-100% - .8rem)" : ".8rem"})`;
        clearTrail();
      } else {
        crosshair.hidden = false;
        if (insideObserverScene || hasActiveAnomaly() || document.querySelector("[data-dust-transition]")) clearTrail();
        else paintTrail(time * 1000, moved && lastX >= 0 && (Math.abs(x - lastX) + Math.abs(y - lastY)) >= 1 &&
          (!document.querySelector("[data-site-header]") || Boolean(document.querySelector("[data-hero-painted]"))), x, y);
      }
      lastX = x;
      lastY = y;
    }

    window.addEventListener("pointermove", hit, { passive: true });
    window.addEventListener("pointerover", hit, { passive: true });
    window.addEventListener("resize", resize, { passive: true });
    fineMedia.addEventListener("change", updateCapability);
    reducedMedia.addEventListener("change", updateCapability);
    gsap.ticker.add(update);
    return () => {
      gsap.ticker.remove(update);
      tween?.kill();
      setActive(false);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", hit);
      window.removeEventListener("pointerover", hit);
      fineMedia.removeEventListener("change", updateCapability);
      reducedMedia.removeEventListener("change", updateCapability);
    };
  }, []);

  return (
    <div className={styles.cursor} data-cursor-overlay aria-hidden="true">
      <canvas className={styles.dust} ref={canvas} data-cursor-dust hidden aria-hidden="true" aria-label={siteCopy.cursorTrail} />
      <div className={styles.crosshair} ref={mark} data-cursor-crosshair hidden><span className={styles.cursorHint} data-cursor-hint /></div>
      <div className={styles.lock} ref={frame} data-cursor-lock hidden>
        <Corners />
        <span className={`label ${styles.cursorLabel}`} ref={label} />
      </div>
    </div>
  );
}

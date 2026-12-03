"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { canHoverWithMotion, hasActiveAnomaly } from "@/lib/motion";
import { siteCopy } from "@/content/content";
import { observer } from "@/lib/observer";
import styles from "./global.module.css";

const particleLimit = 40;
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
    let width = 0;
    let height = 0;
    let lastX = -1;
    let lastY = -1;
    let hoveredX = -1;
    let hoveredY = -1;
    let previousScroll = -1;
    let insideObserverScene = false;

    function sizeCanvas() {
      const scale = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      surface.width = Math.ceil(width * scale);
      surface.height = Math.ceil(height * scale);
      ctx?.setTransform(scale, 0, 0, scale, 0, 0);
      if (ctx) ctx.fillStyle = getComputedStyle(root).getPropertyValue("--ink").trim();
      hoveredX = -1;
    }

    function clearTrail() {
      if (!painted) return;
      ctx?.clearRect(0, 0, width, height);
      dust.forEach((grain) => { grain.birth = -Infinity; });
      painted = false;
      surface.hidden = true;
    }

    function paintTrail(now: number, emit: boolean, x: number, y: number) {
      if (!ctx || (!painted && !emit)) return;
      if (emit && now - lastBirth >= 16) {
        const grain = dust[nextGrain];
        grain.x = x + (Math.random() - 0.5) * 4;
        grain.y = y + (Math.random() - 0.5) * 4;
        grain.dx = (Math.random() - 0.5) * 9;
        grain.size = Math.random() > 0.84 ? 2 : 1;
        grain.birth = now;
        nextGrain = (nextGrain + 1) % particleLimit;
        lastBirth = now;
      }
      if (painted) ctx.clearRect(0, 0, width, height);
      painted = false;
      for (const grain of dust) {
        const lifetime = (now - grain.birth) / particleLife;
        if (lifetime >= 1) continue;
        ctx.globalAlpha = (1 - lifetime) * 0.66;
        ctx.fillRect(
          Math.round(grain.x + lifetime * grain.dx),
          Math.round(grain.y + lifetime * 6),
          grain.size,
          grain.size,
        );
        painted = true;
      }
      surface.hidden = !painted;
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

    function update(time: number) {
      const pointer = observer.getPointer();
      setActive(fineMotion && pointer.active && pointer.type !== "touch");
      if (!active) return;

      const { x, y, vx, vy } = observer.getSnapshot();
      const moved = lastX !== x || lastY !== y;
      if (pointer.x !== hoveredX || pointer.y !== hoveredY || previousScroll !== window.scrollY || (target && !target.isConnected)) {
        hoveredX = pointer.x;
        hoveredY = pointer.y;
        previousScroll = window.scrollY;
        const hovered = document.elementFromPoint(pointer.x, pointer.y);
        const next = hovered?.closest<HTMLElement>('[data-cursor="link"], [data-cursor="media"]') ?? null;
        insideObserverScene = Boolean(hovered?.closest("#hero, #about, #team:has(canvas[data-atlas])"));
        if (next !== target || crosshair.hidden === brackets.hidden) {
          tween?.kill();
          if (next) {
            if (!target) Object.assign(rect, { x: x - 4.5, y: y - 4.5, width: 9, height: 9 });
            const bounds = next.getBoundingClientRect();
            tween = gsap.to(rect, { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, duration: 0.35, ease: "expo.out" });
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
        if (!tween?.isActive()) {
          const bounds = target.getBoundingClientRect();
          Object.assign(rect, { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height });
        }
        brackets.style.transform = `translate3d(${rect.x}px, ${rect.y}px, 0)`;
        brackets.style.setProperty("--lock-width", `${rect.width}px`);
        brackets.style.setProperty("--lock-height", `${rect.height}px`);
        clearTrail();
      } else {
        if (moved || crosshair.hidden) crosshair.style.transform = `translate3d(${Math.round(x - 4.5)}px, ${Math.round(y - 4.5)}px, 0)`;
        crosshair.hidden = false;
        if (insideObserverScene || hasActiveAnomaly() || document.querySelector("[data-dust-transition]")) clearTrail();
        else paintTrail(time * 1000, moved && Math.hypot(vx, vy) > 40 &&
          (!document.querySelector("[data-site-header]") || Boolean(document.querySelector("[data-hero-painted]"))), x, y);
      }
      lastX = x;
      lastY = y;
    }

    sizeCanvas();
    window.addEventListener("resize", sizeCanvas, { passive: true });
    fineMedia.addEventListener("change", updateCapability);
    reducedMedia.addEventListener("change", updateCapability);
    gsap.ticker.add(update);
    return () => {
      gsap.ticker.remove(update);
      tween?.kill();
      setActive(false);
      window.removeEventListener("resize", sizeCanvas);
      fineMedia.removeEventListener("change", updateCapability);
      reducedMedia.removeEventListener("change", updateCapability);
    };
  }, []);

  return (
    <div className={styles.cursor} aria-hidden="true">
      <canvas className={styles.dust} ref={canvas} data-cursor-dust hidden aria-hidden="true" aria-label={siteCopy.cursorTrail} />
      <div className={styles.crosshair} ref={mark} data-cursor-crosshair hidden />
      <div className={styles.lock} ref={frame} data-cursor-lock hidden>
        <Corners />
        <span className={`label ${styles.cursorLabel}`} ref={label} />
      </div>
    </div>
  );
}

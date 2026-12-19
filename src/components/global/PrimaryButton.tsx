"use client";

import { useEffect, useRef, type MouseEvent, type MouseEventHandler, type PointerEvent } from "react";
import gsap from "gsap";
import { cellPath, erodeCells } from "@/lib/erodeCells";
import { canHoverWithMotion, claimAnomaly, motionPriority, prefersReducedMotion } from "@/lib/motion";
import { RouteLink } from "../RouteStage";
import { Corners } from "./Corners";
import styles from "./global.module.css";

const erodeDuration = .25;
const travelTime = erodeDuration - .08;

type PrimaryProps = {
  children: string;
  href?: string;
  disabled?: boolean;
  wide?: boolean;
  active?: boolean;
  slim?: boolean;
  newTab?: boolean;
  arrow?: string;
  inactive?: boolean;
  isSoldOut?: boolean;
  clientRoute?: boolean;
  submit?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement | HTMLAnchorElement>;
};

export function PrimaryButton({ children, href, disabled, wide = false, active = false, slim = false, newTab = false, clientRoute = false, arrow, inactive = false, isSoldOut = false, submit = false, onClick }: PrimaryProps) {
  const fill = useRef<HTMLSpanElement>(null);
  const erode = useRef<{ enter: (event: PointerEvent<HTMLElement>) => void; leave: () => void }>(undefined);

  // Hover dissolves the fill in square cells from where the mouse came in. The button itself never moves.
  useEffect(() => {
    const mask = fill.current!;
    const state = { time: 0 };
    let cells: ReturnType<typeof erodeCells> = [];
    let hovered = false;
    let shape: gsap.core.Tween | undefined;
    let release: (() => void) | undefined;

    function paint() {
      mask.style.clipPath = state.time <= 0 ? "" : cellPath(cells, delay => delay > state.time);
    }
    function settle() {
      shape?.kill();
      shape = undefined;
      state.time = hovered ? erodeDuration : 0;
      paint();
      release?.();
      release = undefined;
    }
    function play() {
      shape?.kill();
      release?.();
      const time = hovered ? erodeDuration : 0, duration = Math.abs(time - state.time);
      if (duration < .001) return settle();
      release = claimAnomaly(motionPriority.interaction, settle);
      if (!release) return settle();
      shape = gsap.to(state, { time, duration, ease: "none", onUpdate: paint, onComplete: settle });
    }
    function leave() {
      if (!hovered) return;
      hovered = false;
      play();
    }
    function reset() { hovered = false; settle(); }
    erode.current = {
      enter(event) {
        if (disabled || event.pointerType === "touch" || !canHoverWithMotion()) return;
        const rect = event.currentTarget.getBoundingClientRect(), width = mask.clientWidth, height = mask.clientHeight;
        cells = erodeCells(width, height, gsap.utils.clamp(0, width, event.clientX - rect.left),
          gsap.utils.clamp(0, height, event.clientY - rect.top), wide || slim ? 24 : 12, travelTime, .08);
        hovered = true;
        play();
      },
      leave,
    };
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    preference.addEventListener("change", reset);
    return () => { preference.removeEventListener("change", reset); reset(); };
  }, [disabled, wide, slim]);

  function strike(x: number, y: number) {
    if (disabled || inactive || prefersReducedMotion()) return;
    window.dispatchEvent(new CustomEvent("dust:burst", { detail: { x, y } }));
  }

  function press(event: PointerEvent<HTMLElement>) {
    if (event.isPrimary && event.button === 0) strike(event.clientX, event.clientY);
  }

  function click(event: MouseEvent<HTMLButtonElement & HTMLAnchorElement>) {
    onClick?.(event);
    if (event.detail !== 0) return;
    const box = event.currentTarget.getBoundingClientRect();
    strike(box.left + box.width / 2, box.top + box.height / 2);
  }

  const icon = arrow ?? (slim ? "→" : "↗");
  const label = (decorative = false) => wide || slim
    ? <span className={wide ? styles.wideLabel : styles.slimLabel}>{children}{icon && (!disabled || isSoldOut) && <span data-struck-arrow={isSoldOut || undefined} aria-hidden={decorative ? undefined : true}>{icon}</span>}</span>
    : children;

  const content = (
    <>
      <span className={styles.shutter}>
        {label()}
        <span className={styles.fill} ref={fill} aria-hidden="true" data-primary-fill>
          {label(true)}
        </span>
      </span>
      <span className={styles.focusCorners} aria-hidden="true"><Corners /></span>
    </>
  );

  const Anchor = clientRoute ? RouteLink : "a";
  return href && !disabled ? (
    <Anchor href={href} target={newTab ? "_blank" : undefined} rel={newTab ? "noopener noreferrer" : undefined} aria-current={active ? "location" : undefined} onPointerEnter={event => erode.current?.enter(event)} onPointerLeave={() => erode.current?.leave()} onPointerDown={press} onClick={click} className={`label ${styles.primary}`} data-wide-primary={wide ? "" : undefined}>
      {content}
    </Anchor>
  ) : (
    <button type={submit ? "submit" : "button"} onPointerEnter={event => erode.current?.enter(event)} onPointerLeave={() => erode.current?.leave()} onPointerDown={press} onClick={click} disabled={disabled} aria-disabled={disabled || inactive || undefined} className={`label ${styles.primary}`} data-wide-primary={wide ? "" : undefined}>
      {content}
    </button>
  );
}

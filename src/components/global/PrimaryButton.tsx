"use client";

import { useCallback, useEffect, useRef, type MouseEventHandler } from "react";
import gsap from "gsap";
import { canHoverWithMotion, claimAnomaly, motionPriority, prefersReducedMotion } from "@/lib/motion";
import { cellPath, erodeCells } from "@/lib/erodeCells";
import { RouteLink } from "../RouteStage";
import { Corners } from "./Cursor";
import styles from "./global.module.css";

const erodeDuration = 0.25;
const travelTime = erodeDuration - 0.08;
const magneticLimit = 10;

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
  const control = useRef<HTMLButtonElement | HTMLAnchorElement>(null);
  const plate = useRef<HTMLSpanElement>(null);
  const shutter = useRef<HTMLSpanElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const attach = useCallback((node: HTMLButtonElement | HTMLAnchorElement | null) => { control.current = node; }, []);

  useEffect(() => {
    const root: HTMLElement = control.current!;
    const magnetic = plate.current!;
    const surface = shutter.current!;
    const mask = fill.current!;
    const state = { time: 0 };
    let cells: ReturnType<typeof erodeCells> = [];
    let hovered = false;
    let shape: gsap.core.Tween | undefined;
    let press: Animation | undefined;
    let release: (() => void) | undefined;

    const pullX = gsap.quickTo(magnetic, "x", { duration: 0.32, ease: "expo.out" });
    const pullY = gsap.quickTo(magnetic, "y", { duration: 0.32, ease: "expo.out" });

    function paint() {
      if (state.time <= 0) {
        mask.style.clipPath = "";
        return;
      }
      mask.style.clipPath = cellPath(cells, delay => delay > state.time);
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
      const end = hovered ? erodeDuration : 0;
      if (Math.abs(end - state.time) < 0.001) return settle();
      release = claimAnomaly(motionPriority.interaction, settle);
      if (!release) return settle();
      shape = gsap.to(state, {
        time: end,
        duration: Math.abs(end - state.time),
        ease: "none",
        onUpdate: paint,
        onComplete: settle,
      });
    }

    function enter(event: PointerEvent) {
      if (disabled || event.pointerType === "touch" || !canHoverWithMotion()) return;
      const rect = root.getBoundingClientRect();
      const width = mask.clientWidth;
      const height = mask.clientHeight;
      const originX = Math.min(width, Math.max(0, event.clientX - rect.left));
      const originY = Math.min(height, Math.max(0, event.clientY - rect.top));
      cells = erodeCells(width, height, originX, originY, wide || slim ? 24 : 12, travelTime, .08);
      hovered = true;
      play();
    }

    function focus() {
      if (!inactive || disabled || !canHoverWithMotion()) return;
      cells = erodeCells(mask.clientWidth, mask.clientHeight, mask.clientWidth / 2, mask.clientHeight / 2, 24, travelTime, .08);
      hovered = true;
      play();
    }

    function move(event: PointerEvent) {
      if (wide || slim || !hovered || event.pointerType === "touch") return;
      const rect = root.getBoundingClientRect();
      const x = (event.clientX - rect.left - rect.width / 2) / (rect.width / 2);
      const y = (event.clientY - rect.top - rect.height / 2) / (rect.height / 2);
      const length = Math.max(1, Math.hypot(x, y));
      pullX(x / length * magneticLimit);
      pullY(y / length * magneticLimit);
    }

    function leave() {
      if (!hovered) return;
      hovered = false;
      pullX(0);
      pullY(0);
      play();
    }

    function strike(x: number, y: number) {
      if (disabled || inactive || prefersReducedMotion()) return;
      press?.cancel();
      press = surface.animate(
        [{ transform: "scale(.98)" }, { transform: "scale(1)" }],
        { duration: 80, easing: "steps(1, end)" },
      );
      window.dispatchEvent(new CustomEvent("dust:burst", { detail: { x, y } }));
    }

    function pointerDown(event: PointerEvent) {
      if (event.isPrimary && event.button === 0) strike(event.clientX, event.clientY);
    }

    function keyboardClick(event: MouseEvent) {
      if (event.detail !== 0) return;
      const box = root.getBoundingClientRect();
      strike(box.left + box.width / 2, box.top + box.height / 2);
    }

    function reset() {
      hovered = false;
      settle();
      press?.cancel();
      pullX.tween.pause();
      pullY.tween.pause();
      gsap.set(magnetic, { clearProps: "transform" });
    }

    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    preference.addEventListener("change", reset);
    root.addEventListener("pointerenter", enter);
    root.addEventListener("pointermove", move);
    root.addEventListener("pointerleave", leave);
    root.addEventListener("pointerdown", pointerDown);
    root.addEventListener("click", keyboardClick);
    root.addEventListener("focus", focus);
    root.addEventListener("blur", leave);

    return () => {
      preference.removeEventListener("change", reset);
      root.removeEventListener("pointerenter", enter);
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
      root.removeEventListener("pointerdown", pointerDown);
      root.removeEventListener("click", keyboardClick);
      root.removeEventListener("focus", focus);
      root.removeEventListener("blur", leave);
      reset();
      pullX.tween.kill();
      pullY.tween.kill();
    };
  }, [disabled, inactive, wide, slim]);

  const icon = arrow ?? (slim ? "→" : "↗");
  const label = (decorative = false) => wide || slim
    ? <span className={wide ? styles.wideLabel : styles.slimLabel}>{children}{icon && (!disabled || isSoldOut) && <span data-struck-arrow={isSoldOut || undefined} aria-hidden={decorative ? undefined : true}>{icon}</span>}</span>
    : children;

  const content = (
    <>
      <span className={styles.plate} ref={plate}>
        <span className={styles.shutter} ref={shutter}>
          {label()}
          <span className={styles.fill} ref={fill} aria-hidden="true" data-erosion-mask>
            {label(true)}
          </span>
        </span>
      </span>
      <span className={styles.focusCorners} aria-hidden="true"><Corners /></span>
    </>
  );

  const Anchor = clientRoute ? RouteLink : "a";
  return href && !disabled ? (
    <Anchor href={href} target={newTab ? "_blank" : undefined} rel={newTab ? "noopener noreferrer" : undefined} aria-current={active ? "location" : undefined} ref={attach} onClick={onClick} className={`label ${styles.primary}`} data-wide-primary={wide ? "" : undefined} data-cursor="link">
      {content}
    </Anchor>
  ) : (
    <button type={submit ? "submit" : "button"} ref={attach} onClick={onClick} disabled={disabled} aria-disabled={disabled || inactive || undefined} className={`label ${styles.primary}`} data-wide-primary={wide ? "" : undefined} data-cursor={disabled ? undefined : "link"}>
      {content}
    </button>
  );
}

"use client";

import type { MouseEvent, MouseEventHandler, PointerEvent } from "react";
import { prefersReducedMotion } from "@/lib/motion";
import { RouteLink } from "../RouteStage";
import { Corners } from "./Corners";
import styles from "./global.module.css";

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
        <span className={styles.fill} aria-hidden="true" data-primary-fill>
          {label(true)}
        </span>
      </span>
      <span className={styles.focusCorners} aria-hidden="true"><Corners /></span>
    </>
  );

  const Anchor = clientRoute ? RouteLink : "a";
  return href && !disabled ? (
    <Anchor href={href} target={newTab ? "_blank" : undefined} rel={newTab ? "noopener noreferrer" : undefined} aria-current={active ? "location" : undefined} onPointerDown={press} onClick={click} className={`label ${styles.primary}`} data-wide-primary={wide ? "" : undefined}>
      {content}
    </Anchor>
  ) : (
    <button type={submit ? "submit" : "button"} onPointerDown={press} onClick={click} disabled={disabled} aria-disabled={disabled || inactive || undefined} className={`label ${styles.primary}`} data-wide-primary={wide ? "" : undefined}>
      {content}
    </button>
  );
}

"use client";

import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { motionPriority, prefersReducedMotion } from "@/lib/motion";
import { scrambleText } from "@/lib/scramble";
import { scrollToSection } from "@/lib/scroll";
import { RouteLink } from "../RouteStage";
import styles from "./global.module.css";

function goToAnchor(link: HTMLAnchorElement, preventDefault: () => void) {
  const { hash, pathname, origin, target } = link;
  if (target || !hash) return;
  if (origin !== location.origin || pathname !== location.pathname) return;
  let id: string;
  try {
    id = decodeURIComponent(hash.slice(1));
  } catch {
    return;
  }
  const section = document.getElementById(id);
  if (!section) return;
  preventDefault();
  if (location.hash !== hash) history.pushState(null, "", hash);
  section.focus({ preventScroll: true });
  scrollToSection(section);
}

function modified(event: MouseEvent<HTMLAnchorElement>) {
  return event.defaultPrevented || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey;
}

export function followAnchor(event: MouseEvent<HTMLAnchorElement>) {
  if (!modified(event)) goToAnchor(event.currentTarget, () => event.preventDefault());
}

export function TextLink({ href, children, onClick, clientRoute = false, newTab = false, arrow = "↗" }: { href: string; children: ReactNode; clientRoute?: boolean; newTab?: boolean; arrow?: string; onClick?: (event: MouseEvent<HTMLAnchorElement>) => void }) {
  const Anchor = clientRoute ? RouteLink : "a";
  return (
    <Anchor target={newTab ? "_blank" : undefined} rel={newTab ? "noopener" : undefined} className={styles.textLink} href={href} onClick={event => { onClick?.(event); followAnchor(event); }}>
      <span>{children}</span>
      {arrow && <span aria-hidden="true">{arrow}</span>}
      <span className={styles.underline} aria-hidden="true">
        {Array.from({ length: 8 }, (_, segment) => <span key={segment} />)}
      </span>
    </Anchor>
  );
}

export function NavLink({ href, index, children, active = false, onNavigate }: { href: string; index: string; children: string; active?: boolean; onNavigate?: () => void }) {
  const label = useRef<HTMLSpanElement>(null);
  const stop = useRef<() => void>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const touch = useRef(false);
  const text = children.toUpperCase();

  useEffect(() => () => { stop.current?.(); clearTimeout(timer.current); }, [text]);

  return (
    <RouteLink
      className={`label ${styles.navLink}`}
      href={href}
      aria-label={children}
      aria-current={active ? "location" : undefined}
      onPointerDown={event => { touch.current = event.pointerType === "touch"; }}
      onClick={event => {
        if (modified(event)) return;
        if (event.detail && touch.current && onNavigate && event.currentTarget.pathname === location.pathname && !prefersReducedMotion() && label.current) {
          event.preventDefault();
          const link = event.currentTarget;
          clearTimeout(timer.current);
          stop.current?.();
          stop.current = scrambleText(label.current, text, motionPriority.interaction, 5);
          timer.current = setTimeout(() => { onNavigate(); goToAnchor(link, () => {}); }, 200);
        } else {
          if (event.currentTarget.pathname === location.pathname) onNavigate?.();
          followAnchor(event);
        }
      }}
    >
      <span className={styles.navIndex} aria-hidden="true">{index}</span>
      <span ref={label} aria-hidden="true" data-nav-label>{text}</span>
    </RouteLink>
  );
}

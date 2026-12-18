"use client";

import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { canHoverWithMotion, claimAnomaly, motionPriority, prefersReducedMotion } from "@/lib/motion";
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
  const link = useRef<HTMLAnchorElement>(null);
  const underline = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = link.current!;
    const track = underline.current!;
    const segments = [...track.children] as HTMLElement[];
    let timer: ReturnType<typeof setTimeout>;
    let release: (() => void) | undefined;
    let hovering = false;

    function settle() {
      clearTimeout(timer);
      root.dataset.underline = hovering ? "joined" : "idle";
      segments.forEach((segment) => { segment.style.transform = ""; });
      release?.();
      release = undefined;
    }

    function enter(event: PointerEvent) {
      if (event.pointerType === "touch" || !canHoverWithMotion()) return;
      hovering = true;
      release = claimAnomaly(motionPriority.interaction, settle);
      if (!release) return settle();
      root.dataset.underline = "shift";
      segments.forEach((segment) => {
        const jog = Math.random() > 0.5 ? 2 : -2;
        segment.style.transform = `translate(${jog}px, ${jog}px)`;
      });
      timer = setTimeout(settle, 120);
    }

    function leave() {
      hovering = false;
      settle();
    }

    root.addEventListener("pointerenter", enter);
    root.addEventListener("pointerleave", leave);
    return () => {
      root.removeEventListener("pointerenter", enter);
      root.removeEventListener("pointerleave", leave);
      leave();
    };
  }, []);

  const Anchor = clientRoute ? RouteLink : "a";
  return (
    <Anchor target={newTab ? "_blank" : undefined} rel={newTab ? "noopener" : undefined} className={styles.textLink} href={href} ref={link} data-cursor="link" onClick={event => { onClick?.(event); followAnchor(event); }}>
      <span>{children}</span>
      {arrow && <span className={styles.arrow} aria-hidden="true">{arrow}</span>}
      <span className={styles.underline} ref={underline} aria-hidden="true">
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
      data-cursor="link"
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
      onPointerEnter={(event) => {
        if (event.pointerType === "touch" || !canHoverWithMotion() || !label.current) return;
        stop.current?.();
        stop.current = scrambleText(label.current, text, motionPriority.interaction);
      }}
      onPointerLeave={() => stop.current?.()}
    >
      <span className={styles.navIndex} aria-hidden="true">{index}</span>
      <span ref={label} aria-hidden="true" data-nav-label>{text}</span>
    </RouteLink>
  );
}

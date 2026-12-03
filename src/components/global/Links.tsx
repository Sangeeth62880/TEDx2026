"use client";

import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { canHoverWithMotion, claimAnomaly, motionPriority } from "@/lib/motion";
import { scrambleText } from "@/lib/scramble";
import { scrollToSection } from "@/lib/scroll";
import styles from "./global.module.css";

function followAnchor(event: MouseEvent<HTMLAnchorElement>) {
  const { hash, pathname, origin, target } = event.currentTarget;
  if (event.defaultPrevented || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey || target || !hash) return;
  if (origin !== location.origin || pathname !== location.pathname) return;
  let id: string;
  try {
    id = decodeURIComponent(hash.slice(1));
  } catch {
    return;
  }
  const section = document.getElementById(id);
  if (!section) return;
  event.preventDefault();
  if (location.hash !== hash) history.pushState(null, "", hash);
  section.focus({ preventScroll: true });
  scrollToSection(section);
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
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

  return (
    <a className={styles.textLink} href={href} ref={link} data-cursor="link" onClick={followAnchor}>
      <span>{children}</span>
      <span className={styles.arrow} aria-hidden="true">↗</span>
      <span className={styles.underline} ref={underline} aria-hidden="true">
        {Array.from({ length: 8 }, (_, segment) => <span key={segment} />)}
      </span>
    </a>
  );
}

export function NavLink({ href, index, children, active = false }: { href: string; index: string; children: string; active?: boolean }) {
  const label = useRef<HTMLSpanElement>(null);
  const stop = useRef<() => void>(undefined);
  const text = children.toUpperCase();

  useEffect(() => () => stop.current?.(), [text]);

  return (
    <a
      className={`label ${styles.navLink}`}
      href={href}
      data-cursor="link"
      aria-label={children}
      aria-current={active ? "location" : undefined}
      onClick={followAnchor}
      onPointerEnter={(event) => {
        if (event.pointerType === "touch" || !canHoverWithMotion() || !label.current) return;
        stop.current?.();
        stop.current = scrambleText(label.current, text, motionPriority.interaction);
      }}
      onPointerLeave={() => stop.current?.()}
    >
      <span className={styles.navIndex} aria-hidden="true">{index}</span>
      <span ref={label} aria-hidden="true" data-nav-label>{text}</span>
    </a>
  );
}

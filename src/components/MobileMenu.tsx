"use client";

import { useEffect, useRef, useState } from "react";
import { navigationSections, siteCopy } from "@/content/content";
import { useReducedMotion } from "@/lib/motion";
import { lockScroll, nextFrame } from "@/lib/scroll";
import { NavLink } from "./global/Links";
import styles from "./mobile-menu.module.css";

const copy = siteCopy.navigation;
const links = navigationSections;

const desktopNavQuery = "(min-width: 56rem)";


export function MobileMenu({ activeId, hrefFor }: { activeId?: string; hrefFor: (id: string) => string }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const dust = useRef<HTMLCanvasElement>(null);
  const unlock = useRef<(() => void) | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();

  function close(restore = true) {
    dialog.current?.close();
    unlock.current?.();
    unlock.current = undefined;
    setOpen(false);
    if (restore) trigger.current?.focus();
  }

  useEffect(() => {
    const wide = matchMedia(desktopNavQuery);
    const resize = () => { if (wide.matches && dialog.current?.open) close(false); };
    const leave = () => { if (dialog.current?.open) close(false); };
    wide.addEventListener("change", resize);
    window.addEventListener("route:leaving", leave);
    return () => {
      wide.removeEventListener("change", resize);
      window.removeEventListener("route:leaving", leave);
      unlock.current?.();
    };
  }, []);

  useEffect(() => {
    if (!open || reduced) return;
    const field = dust.current!;
    const ctx = field.getContext("2d");
    if (!ctx) return;
    const grains = Array.from({ length: 550 }, () => [Math.random(), Math.random(), Math.random()]);
    let id: (() => void) | undefined;
    function paint(now: number) {
      if (!ctx || document.hidden) { id = undefined; return; }
      const width = field.clientWidth, height = field.clientHeight;
      if (field.width !== width || field.height !== height) { field.width = width; field.height = height; }
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#edece7";
      grains.forEach(([x, y, strength]) => {
        ctx.globalAlpha = .05 + strength * .24;
        ctx.fillRect(x * width + Math.sin(now * .00035 + y * 12) * 10,
          ((y + 1 - (now * (.00001 + strength * .000008)) % 1) % 1) * height, strength > .88 ? 2 : 1, 1);
      });
      id = nextFrame(paint);
    }
    const wake = () => { if (!id && !document.hidden) id = nextFrame(paint); };
    document.addEventListener("visibilitychange", wake);
    wake();
    return () => { id?.(); document.removeEventListener("visibilitychange", wake); };
  }, [open, reduced]);

  return <div className={styles.mobile}>
    <button type="button" className={`label ${styles.trigger}`} ref={trigger} aria-expanded={open} aria-controls="mobile-menu"
      onClick={() => { dialog.current?.showModal(); unlock.current = lockScroll(); setOpen(true); }}>{copy.menu}</button>
    <noscript>
      <details className={styles.fallbackMenu}>
        <summary className="label">{copy.menu}</summary>
        <nav className="label" aria-label={copy.label}>
          {links.map(([id, label]) => <a key={id} href={hrefFor(id)}>{label}</a>)}
        </nav>
      </details>
    </noscript>
    <dialog className={styles.dialog} id="mobile-menu" aria-label={copy.menu} ref={dialog}
      onCancel={event => { event.preventDefault(); close(); }}>
      <canvas ref={dust} hidden={!open || reduced} aria-hidden="true" aria-label={siteCopy.menuDust} />
      <button type="button" className={`label ${styles.close}`} onClick={() => close()}>{siteCopy.close}</button>
      {open && <nav aria-label={copy.label}>
        <ol>{links.map(([id, label], index) =>
          <li key={id}><NavLink href={hrefFor(id)} index={String(index + 1).padStart(2,"0")} active={id === activeId} onNavigate={() => close(false)}>{label}</NavLink></li>
        )}</ol>
      </nav>}
    </dialog>
  </div>;
}

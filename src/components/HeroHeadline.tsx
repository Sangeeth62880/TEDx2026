"use client";

import { useEffect, useRef } from "react";
import { canHoverWithMotion, claimAnomaly, hasActiveAnomaly, motionPriority } from "@/lib/motion";
import { observer } from "@/lib/observer";
import { SliceRevealBands } from "./global/TextEffects";
import styles from "../../app/foundation.module.css";

export function HeroHeadline({ title }: { title: string }) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const root = heading.current!;
    const frame = root.closest("section")!;
    const glyphs = [...root.children] as HTMLElement[];
    let glyph: HTMLElement | undefined;
    let release: (() => void) | undefined;
    let interval: ReturnType<typeof setTimeout>;
    let hold: ReturnType<typeof setTimeout>;

    function safeDistance(element: HTMLElement) {
      const pointer = observer.getPointer();
      if (!pointer.active) return true;
      const rect = element.getBoundingClientRect();
      const safeX = (x: number) => x < rect.left - innerWidth * 0.22 || x > rect.right + innerWidth * 0.22;
      return safeX(pointer.x) && safeX(observer.getSnapshot().x);
    }

    function settle() {
      clearTimeout(hold);
      glyph?.removeAttribute("data-shift");
      glyph = undefined;
      release?.();
      release = undefined;
    }

    function schedule() {
      interval = setTimeout(() => {
        if (canHoverWithMotion() && !document.hidden && frame.getBoundingClientRect().top >= 0 && !hasActiveAnomaly()) {
          const candidates = glyphs.filter(safeDistance);
          const candidate = candidates[Math.floor(Math.random() * candidates.length)];
          if (candidate) {
            release = claimAnomaly(motionPriority.reveal, settle);
            if (release) {
              glyph = candidate;
              glyph.dataset.shift = "true";
              hold = setTimeout(settle, 120);
            }
          }
        }
        schedule();
      }, 6000 + Math.random() * 3000);
    }

    const unsubscribe = observer.subscribe(() => {
      if (glyph && (!canHoverWithMotion() || !safeDistance(glyph))) settle();
    });
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    preference.addEventListener("change", settle);
    window.addEventListener("scroll", settle, { passive: true });
    document.addEventListener("visibilitychange", settle);
    schedule();

    return () => {
      clearTimeout(interval);
      unsubscribe();
      preference.removeEventListener("change", settle);
      window.removeEventListener("scroll", settle);
      document.removeEventListener("visibilitychange", settle);
      settle();
    };
  }, []);

  return (
    <h1 ref={heading} id="theme" data-reveal className={`display ${styles.title}`} aria-label={title}>
      {[...title].map((letter, index) => (
        <span className={styles.glyph} key={index} aria-hidden="true">
          {letter}
          <span className={styles.introBands}><SliceRevealBands text={letter} /></span>
          <span className={styles.band}>{letter}</span>
          <span className={styles.band}>{letter}</span>
          <span className={styles.band}>{letter}</span>
        </span>
      ))}
    </h1>
  );
}

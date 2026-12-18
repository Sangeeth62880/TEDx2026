"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { prefersReducedMotion } from "@/lib/motion";
import { getScrollSnapshot } from "@/lib/scroll";
import styles from "./global.module.css";

export function Hud() {
  const tick = useRef<HTMLSpanElement>(null);
  const stack = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const progress = tick.current!;
    const progressTrack = stack.current!;

    let lastTime = -1;
    let lastProgress = -1;
    const update = (time: number) => {
      if (time - lastTime < 1 / 12) return;
      lastTime = time;
      const scroll = getScrollSnapshot();
      const notch = prefersReducedMotion() ? 0 : Math.round(scroll.progress * 120);
      if (notch !== lastProgress) {
        progress.style.transform = `translateY(${Math.round(travel * notch / 120)}px)`;
      }
      lastProgress = notch;
    };
    let travel = progressTrack.clientHeight - progress.clientHeight;
    const resize = () => {
      travel = progressTrack.clientHeight - progress.clientHeight;
      lastProgress = -1;
    };
    window.addEventListener("resize", resize, { passive: true });
    gsap.ticker.add(update);

    return () => {
      window.removeEventListener("resize", resize);
      gsap.ticker.remove(update);
    };
  }, []);

  return (
    <div className={`label ${styles.hud}`} aria-hidden="true" data-hud>
      <div className={styles.hudTrack} data-hud-track ref={stack}><span ref={tick} /></div>
    </div>
  );
}

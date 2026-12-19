"use client";

import { useEffect, useRef, useState } from "react";
import { aboutBanner } from "@/config/about";
import { ANOMALY_X } from "@/lib/anomalyX";
import styles from "../../../app/foundation.module.css";

/** The grid's "×" as two strokes, sized to the cap height in CSS. */
function Cross() {
  return <svg className={styles.bannerCross} viewBox="0 0 10 10" strokeWidth={ANOMALY_X.glyph.stroke}>
    <path d="M0 0 10 10M10 0 0 10" vectorEffect="non-scaling-stroke" />
  </svg>;
}

/** A slow, seamless loop: the track moves left by exactly one set, then repeats. Reduced motion shows one still set (CSS). */
export function AboutBanner() {
  const view = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [copies, setCopies] = useState(4);

  useEffect(() => {
    const set = track.current!.firstElementChild!;
    // Fires once on observe, then on window resize and when the web font changes the set's width.
    const size = new ResizeObserver(() => {
      const width = set.getBoundingClientRect().width;
      if (!width) return;
      track.current!.style.setProperty("--banner-shift", `${-width}px`);
      track.current!.style.setProperty("--banner-duration", `${width / aboutBanner.speedPxPerS}s`);
      // One set leaves during the loop, so the rest must still cover twice the window.
      setCopies(Math.ceil(2 * window.innerWidth / width) + 1);
    });
    size.observe(set);
    size.observe(view.current!);
    // Under the hero, About's edge touches the window's and would count as visible; the 1px inset rules that out.
    const visibility = new IntersectionObserver(([entry]) => track.current!.toggleAttribute("data-running", entry.isIntersecting), { rootMargin: "-1px" });
    visibility.observe(document.getElementById("about")!);
    return () => { size.disconnect(); visibility.disconnect(); };
  }, []);

  return <>
    <p className={styles.sr}>{aboutBanner.banner.join(" · ")}</p>
    <div ref={view} className={styles.bannerView} aria-hidden="true">
      <div ref={track} className={styles.bannerTrack} data-about-banner>
        {Array.from({ length: copies }, (_, copy) => <div key={copy} className={styles.bannerSet}>
          {aboutBanner.banner.map(item => <span key={item} className={styles.bannerItem}>{item}<Cross /></span>)}
        </div>)}
      </div>
    </div>
  </>;
}

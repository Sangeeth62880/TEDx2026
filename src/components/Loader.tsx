"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { artwork, siteCopy } from "@/content/content";
import type { Experience } from "@/gl/Experience";
import { useReducedMotion } from "@/lib/motion";
import { lockScroll } from "@/lib/scroll";

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const journey = [
  { from: "scatter", to: "logo", start: .4, end: 1.8, delay: "center" },
  { from: "logo", to: "plume", start: 2.4, end: 2.93, delay: "edge" },
  { from: "plume", to: "figure", start: 2.93, end: 3.8, delay: "edge" },
] as const;
const key = "tedxcusat:calibrated";

export function Loader({ experience, assets, failed }: { experience: Experience | null; assets: number; failed: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(false);
  const [fonts, setFonts] = useState(0);
  const [fontTotal, setFontTotal] = useState(3);
  const reduced = useReducedMotion();
  const complete = useCallback(() => {
    setDone(true);
    try { sessionStorage.setItem(key, "1"); } catch { /* Private browsing */ }
  }, []);

  useEffect(() => {
    let alive = true;
    const faces = [...document.fonts].filter(f => f.family.includes("Fallback") === false);
    setFontTotal(faces.length);
    for (const face of faces) face.load().catch(() => undefined).then(() => { if (alive) setFonts(n => n + 1); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (done || matchMedia("(hover: none) and (pointer: coarse) and (prefers-reduced-motion: no-preference)").matches) return;
    const unlock = lockScroll();
    const nodes = document.querySelectorAll<HTMLElement>("[data-site-header], #hero, main > div:nth-child(2)");
    nodes.forEach(node => node.inert = true);
    return () => { unlock(); nodes.forEach(node => node.inert = false); };
  }, [done]);

  useEffect(() => {
    if (done) {
      if (experience) {
        experience.beforeFrame = undefined;
        if (experience.reveal === 0) experience.settleIntroClock();
        experience.reveal = 1;
        if (experience.dust) { experience.dust.opacity = 0; experience.dust.residue = 0; experience.dust.departure = 0; }
      }
      return;
    }
    if ((!experience && !failed) || fonts < fontTotal) return;
    const element = root.current!;
    const dust = experience?.dust;
    const still = reduced || !dust;
    let repeat = false;
    try { repeat = sessionStorage.getItem(key) === "1"; } catch { /* Storage is optional */ }
    const duration = still ? 600 : repeat ? 1200 : 4200;
    let start: number | undefined;
    let progress = 0, leg = "", id = 0;
    experience?.settleIntroClock();
    function paint(now: number) {
      start ??= now;
      const t = clamp((now - start) / duration) * 4.2;
      const reveal = still ? smooth(t / 4.2) : smooth((t - 3.8) / .4);
      const mark = still ? 1 - reveal : smooth((t - 1.62) / .18) * (1 - smooth((t - 2.4) / .16));
      if (dust && !still) {
        const step = t < journey[1].start ? journey[0] : t < journey[2].start ? journey[1] : journey[2];
        progress = clamp((t - step.start) / (step.end - step.start));
        if (leg !== step.to) {
          dust.scrub(step.from, step.to, () => progress, step.delay);
          leg = step.to;
        }
        dust.logoColor = step.to === "logo" ? smooth(progress) : step.from === "logo" ? 1 - smooth(progress) : 0;
        dust.departure = reveal;
        dust.residue = mark;
        dust.slice = t >= 2.1 && t < 2.2;
        dust.amplitude = Math.min(innerWidth * .13, 130);
        dust.opacity = smooth((t - .4) / .45) * (1 - mark) * (1 - reveal) * (.68 + .32 * smooth((t - .8) / .9));
      }
      const heroReveal = still ? 1 : reveal;
      if (experience && experience.reveal !== heroReveal) experience.reveal = heroReveal;
      element.style.setProperty("--mark", String(mark));
      document.documentElement.style.setProperty("--entry", String(reveal));
      element.dataset.still = String(still);
      if (t >= 4.2) complete();
      else if (still) id = requestAnimationFrame(paint);
    }
    function visibility() {
      if (document.hidden) { cancelAnimationFrame(id); id = 0; }
      else if (still && !id) id = requestAnimationFrame(paint);
    }
    document.addEventListener("visibilitychange", visibility);
    if (still) visibility();
    else if (experience) {
      experience.beforeFrame = paint;
      experience.requestFrame();
    }
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      cancelAnimationFrame(id);
      if (experience) experience.beforeFrame = undefined;
      document.documentElement.style.removeProperty("--entry");
    };
  }, [experience, failed, done, reduced, fonts, fontTotal, complete]);

  if (done) return null;
  return <div className="calibration" ref={root} data-calibration="">
    <div className="calibration-ground" />
    <img className="calibration-logo" src={artwork.logo.src} alt={artwork.logo.alt} width={artwork.logo.width} height={artwork.logo.height} />
    <div className="calibration-readout label" role="status" aria-live="polite" aria-atomic="true">
      <span>{failed ? siteCopy.staticReady : siteCopy.calibrating}</span>
      <span>{failed ? 100 : Math.round(100 * (assets + fonts) / (3 + fontTotal))}%</span>
    </div>
    <button className="calibration-skip label" onClick={complete}>{siteCopy.skip}</button>
  </div>;
}

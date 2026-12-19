"use client";

import { useEffect, useRef } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { GRID_WAVE, GridWave } from "@/lib/gridWave";
import { useReducedMotion } from "@/lib/motion";

/**
 * The outro of the section it is placed in: a baseline grid covers the next section, whatever that is, and clears
 * diagonally as it scrolls in. Scrubbed and reversible, with no pin.
 */
export function SectionWipe({ className }: { className: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const surface = canvas.current!;
    const next = surface.parentElement!.nextElementSibling;
    if (reduced || !next) return;
    const wave = new GridWave(surface);
    let last = -1;
    const draw = (progress: number) => {
      if (progress === last) return;
      last = progress;
      surface.hidden = progress === 1;
      if (progress < 1) wave.draw(progress, "clear");
    };
    const trigger = ScrollTrigger.create({
      id: "speakers-outro",
      trigger: next,
      start: `top ${GRID_WAVE.section.from * 100}%`,
      end: `top ${GRID_WAVE.section.to * 100}%`,
      onUpdate: self => draw(self.progress),
      onRefresh: self => {
        // Never taller than the section it covers, so it cannot lengthen the page.
        const height = Math.min(innerHeight, next.getBoundingClientRect().height);
        surface.style.height = height + "px";
        wave.resize(document.documentElement.clientWidth, height);
        last = -1;
        draw(self.progress);
      },
    });
    return () => { trigger.kill(); surface.hidden = true; };
  }, [reduced]);

  return <canvas ref={canvas} className={className} hidden aria-hidden="true" data-section-wipe />;
}

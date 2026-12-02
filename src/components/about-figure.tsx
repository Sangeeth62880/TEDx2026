"use client";

import { useEffect, useRef } from "react";
import type { Figure } from "@/content/content";

export function AboutFigure({ figure }: { figure: Figure }) {
  const photo = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const frame = photo.current;
    if (!frame || !("IntersectionObserver" in window) ||
      matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Keep the final still if the visitor already reached the photograph.
    if (frame.getBoundingClientRect().top < window.innerHeight) return;
    frame.dataset.seam = "waiting";
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      frame.dataset.seam = "opened";
      observer.disconnect();
    }, { rootMargin: "0px 0px -12% 0px" });
    observer.observe(frame);

    return () => {
      observer.disconnect();
      delete frame.dataset.seam;
    };
  }, [figure.image.src]);

  const { image, caption, credit } = figure;
  return (
    <figure className="about-figure">
      <div className="about-photo" ref={photo}>
        <img className="about-photo-main" src={image.src} alt={image.alt} loading="lazy" decoding="async" />
        <img className="about-photo-strip" src={image.src} alt="" aria-hidden="true" loading="lazy" decoding="async" />
      </div>
      {(caption || credit) && <figcaption>{caption}{credit && <span>{credit}</span>}</figcaption>}
    </figure>
  );
}

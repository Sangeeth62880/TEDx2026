"use client";

import { useEffect, useRef } from "react";
import type { makeParticles } from "./particle-renderer";

const duration = 1780;

function decodeImage(src: string) {
  const image = new Image();
  image.src = src;
  return image.decode().then(() => image);
}

export function OpeningPlayer({ mark, cutout }: { mark: string; cutout: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const layer = canvas?.parentElement;
    const section = layer?.closest<HTMLElement>(".opening");
    const portrait = section?.querySelector<HTMLImageElement>(".opening-image img");
    if (!canvas || !layer || !portrait || layer.dataset.opening !== "pending") return;

    let stopped = false;
    let request = 0;
    const deadline = Number(layer.dataset.openingDeadline);
    const fallback = window.setTimeout(() => {
      if (layer.dataset.opening !== "playing") finish();
    }, Math.max(0, deadline - performance.now()));

    let particles: ReturnType<typeof makeParticles> | undefined;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const abort = new AbortController();
    const options = { signal: abort.signal };

    const finish = () => {
      if (stopped) return;
      stopped = true;
      const skipFocused = layer.contains(document.activeElement);
      delete layer.dataset.opening;
      section?.style.removeProperty("--portrait-reveal");
      cancelAnimationFrame(request);
      clearTimeout(fallback);

      particles?.dispose();
      abort.abort();
      if (skipFocused) section?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
    };

    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish();
    };
    layer.addEventListener("click", finish, options);
    window.addEventListener("keydown", key, options);
    window.addEventListener("hashchange", finish, options);
    window.addEventListener("pagehide", finish, options);
    window.addEventListener("resize", finish, options);
    window.addEventListener("scroll", finish, { ...options, passive: true });
    document.addEventListener("visibilitychange", finish, options);
    canvas.addEventListener("webglcontextlost", finish, options);
    motion.addEventListener("change", finish, options);

    async function start() {
      try {
        if (!canvas || !layer || !portrait) return;
        const [{ makeParticles }, markImage, cutoutImage] = await Promise.all([
          import("./particle-renderer"), decodeImage(mark), decodeImage(cutout), portrait.decode(),
        ]);
        if (stopped || layer.dataset.opening !== "pending" || motion.matches) return finish();
        if (cutoutImage.naturalWidth * portrait.naturalHeight !== cutoutImage.naturalHeight * portrait.naturalWidth) return finish();
        const box = canvas.getBoundingClientRect();
        const target = portrait.getBoundingClientRect();
        if (performance.now() >= deadline || !box.width || !box.height || !target.width || !target.height) return finish();
        particles = makeParticles(canvas, markImage, cutoutImage, box,
          new DOMRect(target.x - box.x, target.y - box.y, target.width, target.height));
        particles.draw(0);
        if (performance.now() >= deadline) return finish();

        layer.dataset.opening = "playing";
        const started = performance.now();
        const frame = (now: number) => {
          const progress = Math.min((now - started) / duration, 1);
          if (progress >= 1 || !particles) return finish();
          particles.draw(progress);
          if (progress >= .91) section?.style.setProperty("--portrait-reveal", String((progress - .91) / .09));
          request = requestAnimationFrame(frame);
        };
        request = requestAnimationFrame(frame);
      } catch {
        finish();
      }
    }

    void start();
    return finish;
  }, [mark, cutout]);

  return <canvas ref={ref} aria-hidden="true" />;
}

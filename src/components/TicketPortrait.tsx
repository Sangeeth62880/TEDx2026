"use client";

import { useLayoutEffect, useRef } from "react";
import { artwork, siteCopy } from "@/content/content";
import { hasActiveAnomaly, prefersReducedMotion } from "@/lib/motion";
import styles from "./tickets.module.css";

const levels = [48, 32, 22, 14, 8, 4, 2, 1];
const ramp = [[5, 2, 3], [74, 10, 13], [224, 45, 45], [237, 236, 231]];
const tones = new Uint8Array(Array.from({ length: 256 }, (_, value) => {
  const position = value / 255 * 3;
  const stop = Math.min(2, Math.floor(position));
  return ramp[stop].map((channel, i) => Math.round(channel + (ramp[stop + 1][i] - channel) * (position - stop)));
}).flat());

export function TicketPortrait() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const surface = canvas.current!;
    const context = surface.getContext("2d");
    if (!context) return;
    const source = document.createElement("canvas");
    const crop = source.getContext("2d", { willReadFrequently: true });
    if (!crop) return;
    const image = new Image();
    let frame = 0;
    let closed = false;
    let start: number | undefined;
    let shown = -1;

    function paint(level: number) {
      if (!source.width || !source.height || !context || level === shown) return;
      shown = level;
      const size = levels[level];
      surface.width = Math.max(1, Math.ceil(source.width / size));
      surface.height = Math.max(1, Math.ceil(source.height / size));
      context.imageSmoothingEnabled = false;
      context.drawImage(source, 0, 0, surface.width, surface.height);
      surface.dataset.portraitLevel = String(size);
    }

    function advance(now: number) {
      if (start === undefined) return;
      const root = document.documentElement;
      const entering = root.hasAttribute("data-ticket-boot") || root.hasAttribute("data-ticket-lock");
      const settle = prefersReducedMotion() || (!entering && hasActiveAnomaly());
      const level = settle ? 7 : Math.max(0, Math.min(7, Math.floor((now - start) * 7 / 900)));
      paint(level);
      if (level < 7) frame = requestAnimationFrame(advance);
    }

    function resolve() {
      cancelAnimationFrame(frame);
      start = performance.now();
      advance(start);
    }

    function prepare() {
      if (closed || !image.naturalWidth || !crop) return;
      const bounds = surface.getBoundingClientRect();
      source.width = Math.max(1, Math.min(520, Math.round(bounds.width)));
      source.height = Math.max(1, Math.round(source.width * bounds.height / Math.max(1, bounds.width)));
      const cropHeight = image.naturalHeight * .86;
      const cropWidth = cropHeight * source.width / source.height;
      crop.drawImage(image, (image.naturalWidth - cropWidth) * .50, image.naturalHeight * .035, cropWidth, cropHeight, 0, 0, source.width, source.height);
      const pixels = crop.getImageData(0, 0, source.width, source.height);
      const data = pixels.data;
      for (let i = 0; i < data.length; i += 4) {
        const luminance = (data[i] * .2126 + data[i + 1] * .7152 + data[i + 2] * .0722) * data[i + 3] / 255;
        const offset = Math.min(255, Math.round(luminance * 1.12)) * 3;
        data[i] = tones[offset];
        data[i + 1] = tones[offset + 1];
        data[i + 2] = tones[offset + 2];
        data[i + 3] = 255;
      }
      crop.putImageData(pixels, 0, 0);
      shown = -1;
      const root = document.documentElement;
      if (prefersReducedMotion() || (!root.hasAttribute("data-ticket-boot") && !root.hasAttribute("data-ticket-lock"))) paint(7);
      else if (start === undefined) paint(0);
      else {
        cancelAnimationFrame(frame);
        advance(performance.now());
      }
    }

    window.addEventListener("tickets:portrait", resolve);
    image.onload = prepare;
    image.src = artwork.hero.portrait;
    return () => {
      closed = true;
      cancelAnimationFrame(frame);
      image.onload = null;
      window.removeEventListener("tickets:portrait", resolve);
    };
  }, []);

  return <figure className={styles.portrait}>
    <div className={styles.image}>
      <canvas ref={canvas} aria-hidden="true" />
    </div>
    <figcaption>{siteCopy.booking.subjectId}</figcaption>
  </figure>;
}

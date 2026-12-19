"use client";

import { useEffect, useRef, useState, type CSSProperties, type ImgHTMLAttributes, type RefObject } from "react";
import { type LocalPhoto } from "@/content/content";
import { claimAnomaly, motionPriority, useReducedMotion } from "@/lib/motion";
import { nextFrame } from "@/lib/scroll";
import styles from "./dust-image.module.css";

const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const sourceSet = (base: string, format: string) =>
  [640, 1280, 2000].map(width => `${base}-${width}.${format} ${width}w`).join(", ");

/**
 * Chrome's media-query list keeps a removed image with `sizes` alive, and the image keeps its whole page alive: every
 * visit to home used to leave one behind. Without its candidates nothing holds it.
 */
export function releaseImage(image: HTMLImageElement, sources: Iterable<Element>) {
  if (image.isConnected) return;
  for (const source of sources) source.remove();
  image.removeAttribute("srcset");
  image.removeAttribute("sizes");
}

type ImageProps = Pick<ImgHTMLAttributes<HTMLImageElement>, "alt" | "loading" | "sizes" | "onError" | "fetchPriority">;

export function DustImage({ photo, className, imageProps, fallback, active = true, transition = "viewport", fit = "cover", onExit, controlled, staged = false, dimensions, mobileSource }: {
  photo?: LocalPhoto;
  className?: string;
  imageProps?: ImageProps;
  fallback?: string;
  active?: boolean;
  transition?: "viewport" | "interaction" | "static";
  staged?: boolean;
  dimensions?: { width: number; height: number };
  mobileSource?: string;
  fit?: "cover" | "contain";
  onExit?: () => void;
  controlled?: RefObject<((value: number) => void) | null>;
}) {
  const root = useRef<HTMLDivElement>(null);
  const dom = useRef<HTMLImageElement>(null);
  const progress = useRef(controlled || staged || transition === "interaction" ? 0 : 1);
  const entered = useRef(false);
  const exit = useRef(onExit);
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState(false);
  const current = failed ? undefined : photo;
  useEffect(() => { exit.current = onExit; }, [onExit]);
  useEffect(() => {
    const image = dom.current!, sources = [...image.parentElement!.querySelectorAll("source")];
    return () => releaseImage(image, sources);
  }, []);

  useEffect(() => {
    const host = root.current!, image = dom.current!;
    let layer: HTMLCanvasElement | undefined;
    const target = active ? 1 : 0;
    let frame: (() => void) | undefined;
    let observer: IntersectionObserver | undefined;
    let stopped = false;
    let release: (() => void) | undefined;
    const show = () => {
      progress.current = target;
      host.dataset.resolve = String(target);
      host.dataset.imageVisible = String(active);
      layer?.remove();
      layer = undefined;
      frame = undefined;
      release?.();
      release = undefined;
      if (!active) exit.current?.();
    };

    function showWithoutCanvas() {
      if (!controlled) { show(); return; }
      controlled.current = value => {
        progress.current = value;
        host.dataset.resolve = value.toFixed(3);
        host.dataset.imageVisible = String(value > .5);
      };
      controlled.current(progress.current);
    }

    async function animate() {
      if (!active && progress.current === 0) { show(); return; }
      try { await image.decode(); } catch { if (!stopped) showWithoutCanvas(); return; }
      if (stopped) return;
      if (!host.clientWidth || !host.clientHeight) { showWithoutCanvas(); return; }
      const from = !controlled && transition === "viewport" && active ? 0 : progress.current;
      if (!controlled && from === target) { show(); return; }
      if (!controlled) {
        release = claimAnomaly(transition === "viewport" ? motionPriority.reveal : motionPriority.interaction, () => {
          frame?.();
          show();
        }, transition === "interaction" ? "photo" : undefined);
        if (!release) { show(); return; }
      }
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) { showWithoutCanvas(); return; }
      canvas.setAttribute("aria-hidden", "true");
      canvas.hidden = true;
      host.append(canvas);
      layer = canvas;
      const width = Math.min(320, host.clientWidth);
      const height = Math.max(1, Math.round(width * host.clientHeight / host.clientWidth));
      canvas.width = width;
      canvas.height = height;
      const ratio = fit === "cover" ? Math.max : Math.min;
      const scale = ratio(width / image.naturalWidth, height / image.naturalHeight);
      const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
      context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
      const original = context.getImageData(0, 0, width, height).data;
      const pixels = context.createImageData(width, height);
      const thresholds = new Float32Array(width * height);
      const tones = new Uint8Array(width * height);
      let seed = 397;
      for (let i = 0; i < thresholds.length; i++) {
        const x = i % width, y = Math.floor(i / width), offset = i * 4;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        thresholds[i] = controlled ? seed / 4294967296 : .7 * (x / width) + .3 * seed / 4294967296;
        const luminance = (original[offset] * .299 + original[offset + 1] * .587 + original[offset + 2] * .114) / 255;
        tones[i] = luminance > (bayer[(y % 4) * 4 + x % 4] + .5) / 16 ? 237 : 21;
      }
      function render(value: number) {
        progress.current = value;
        host.dataset.resolve = value.toFixed(3);
        host.dataset.imageVisible = String(value === 1);
        canvas.hidden = value === 1 || (value === 0 && !(staged && active));
        if (canvas.hidden) return;
        for (let i = 0; i < thresholds.length; i++) {
          const offset = i * 4;
          const solid = thresholds[i] < value - .15;
          for (let channel = 0; channel < 3; channel++)
            pixels.data[offset + channel] = solid ? original[offset + channel] : tones[i];
          pixels.data[offset + 3] = staged || thresholds[i] < value ? original[offset + 3] : 0;
        }
        context!.putImageData(pixels, 0, 0);
      }

      if (controlled) {
        controlled.current = render;
        render(progress.current);
        return;
      }
      let start: number | undefined;
      function paint(now: number) {
        start ??= now;
        const fraction = Math.min(1, (now - start) / 420);
        if (fraction === 1) { show(); return; }
        render(from + (target - from) * fraction);
        frame = nextFrame(paint);
      }
      paint(performance.now());
    }

    if (controlled && !reduced) void animate();
    else if (reduced || transition === "static" || (!photo && !fallback)) show();
    else if (transition === "interaction") void animate();
    else if (!active) {
      const rect = host.getBoundingClientRect();
      if (rect.bottom > 0 && rect.top < innerHeight) void animate();
      else show();
    }
    else if (!entered.current) {
      observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting || stopped) return;
        entered.current = true;
        observer?.disconnect();
        void animate();
      }, { threshold: .15 });
      observer.observe(host);
    }
    return () => {
      stopped = true;
      if (controlled) controlled.current = null;
      observer?.disconnect();
      layer?.remove();
      frame?.();
      release?.();
    };
  }, [active, controlled, fallback, fit, photo, reduced, staged, transition]);

  const { sizes = "100vw", loading = transition === "interaction" ? "eager" : "lazy", alt = photo?.alt ?? "", onError, fetchPriority } = imageProps ?? {};
  return <div ref={root} className={`${styles.image} ${className ?? ""}`} data-dust-image
    data-image-visible={!controlled && (transition === "static" || (!staged && transition === "viewport")) && active} data-resolve={progress.current}
    style={{ "--dust-fit": fit, "--photo-tone": current?.dominant, "--photo-preview": current ? `url(${current.blur})` : undefined } as CSSProperties}>
    <picture>
      {mobileSource && <source media="(max-width: 47.99rem)" srcSet={mobileSource} />}
      {current && <source type="image/avif" sizes={sizes} srcSet={sourceSet(current.base, "avif")} />}
      <img ref={dom} src={current ? `${current.base}-640.webp` : fallback} srcSet={current && sourceSet(current.base, "webp")}
        width={current?.width ?? dimensions?.width ?? 400} height={current?.height ?? dimensions?.height ?? 500} alt={alt} sizes={sizes} decoding="async" loading={loading} fetchPriority={fetchPriority}
        onLoad={() => root.current?.setAttribute("data-image-loaded", "")}
        onError={event => { setFailed(true); onError?.(event); }} />
    </picture>
  </div>;
}

"use client";

import { nextFrame } from "@/lib/scroll";

import { useEffect, useRef, useState } from "react";
import { TODO, siteCopy } from "@/content/content";
import type { createSubjectPortrait } from "@/gl/SubjectPortrait";
import { claimAnomaly, motionPriority, prefersReducedMotion } from "@/lib/motion";
import { clampUnit } from "@/lib/baseline";
import styles from "./speakers.module.css";

export function SubjectPortrait({ src, leaving = false, onExit, className }: {
  src: string; leaving?: boolean; onExit?: () => void; className?: string;
}) {
  const image = useRef<HTMLImageElement>(null);
  const output = useRef<HTMLCanvasElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const progress = useRef(0);
  const renderer = useRef<ReturnType<typeof createSubjectPortrait>>(undefined);
  const [loaded, setLoaded] = useState(false);
  const [rendererReady, setRendererReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const exit = useRef(onExit);
  useEffect(() => { exit.current = onExit; }, [onExit]);

  useEffect(() => {
    const img = image.current;
    const canvas = output.current;
    if (!loaded || !img?.naturalWidth || !canvas) return;
    if (prefersReducedMotion()) { setRendererReady(true); return; }
    let disposed = false;
    void import("@/gl/SubjectPortrait").then(module => {
      if (!disposed) renderer.current = module.createSubjectPortrait(canvas, img);
    }).catch(() => { /* The DOM image remains available. */ }).finally(() => {
      if (!disposed) setRendererReady(true);
    });
    return () => { disposed = true; renderer.current?.dispose(); renderer.current = undefined; };
  }, [loaded]);

  useEffect(() => {
    const root = host.current!;
    if (!rendererReady && !leaving) return;
    let raf: (() => void) | undefined;
    let started: number | undefined;
    let settled = false;
    const from = progress.current;
    const target = leaving ? 0 : 1;
    const release = claimAnomaly(motionPriority.interaction, () => {
      raf?.();
      render(performance.now(), true);
    });
    const duration = release ? 450 * Math.abs(target - from) : 0;
    function render(now: number, settle = false) {
      started ??= now;
      const fraction = duration && !settle ? clampUnit((now - started) / duration) : 1;
      progress.current = from + (target - from) * fraction;
      const value = progress.current;
      const gl = renderer.current?.draw(value);
      root.dataset.resolve = value.toFixed(3);
      root.toggleAttribute("data-gl", Boolean(gl));
      root.style.setProperty("--portrait-opacity", String(leaving ? value : gl ? .72 + .28 * value : value));
      if (fraction < 1) raf = nextFrame(render);
      else { settled = true; release?.(); if (leaving) exit.current?.(); }
    }
    function visibility() {
      raf?.();
      if (!document.hidden && !settled) raf = nextFrame(render);
    }
    document.addEventListener("visibilitychange", visibility);
    visibility();
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      raf?.();
      release?.();
    };
  }, [leaving, rendererReady]);

  const pending = !src || src.startsWith(TODO) || failed;
  return <div ref={host} className={`${styles.portrait} ${className ?? ""}`} data-subject-portrait>
    {pending ? <span className="label">{siteCopy.photoPending}</span> : <>
      <img ref={image} src={src} alt="" width={400} height={500} decoding="async" crossOrigin="anonymous" onLoad={() => setLoaded(true)} onError={() => setFailed(true)} />
      <canvas ref={output} aria-hidden="true" aria-label={siteCopy.portraitDisplay} />
    </>}
  </div>;
}

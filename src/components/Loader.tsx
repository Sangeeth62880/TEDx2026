"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import gsap from "gsap";
import { artwork, siteCopy } from "@/content/content";
import type { Experience } from "@/gl/Experience";
import { useReducedMotion } from "@/lib/motion";
import { lockScroll, nextFrame } from "@/lib/scroll";
import { DustImage } from "./DustImage";

const key = "tedxcusat:calibrated";
const fullDuration = 6.4;
const repeatDuration = 2.8;
const preRoll = .6;
const clamp = gsap.utils.clamp(0, 1);
const beats = [0, .6, 1.1, 3, 4.2, 4.7, 6];
let firstEntry = true;

export function Loader({ experience, assets, failed }: { experience: Experience | null; assets: number; failed: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLOutputElement>(null);
  const debug = useRef<HTMLDivElement>(null);
  const resolveLogo = useRef<((value: number) => void) | null>(null);
  const skip = useRef<() => void>(null);
  const current = useRef({ experience, assets, failed });
  const [done, setDone] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => { current.current = { experience, assets, failed }; }, [experience, assets, failed]);

  useEffect(() => {
    if (done) return;
    const element = root.current!;
    const html = document.documentElement;
    const release = lockScroll();
    const nodes = document.querySelectorAll<HTMLElement>("[data-site-header], #hero, main > div:nth-child(2)");
    const inert = Array.from(nodes, node => node.inert);
    nodes.forEach(node => { node.inert = true; });

    const mode = new URLSearchParams(location.search).get("loader");
    let repeat = false;
    try { repeat = sessionStorage.getItem(key) === "1"; } catch { /* Storage is optional. */ }
    const rate = mode === "slow" ? .5 : mode === "full" || mode === "hold" || !repeat ? 1 : fullDuration / repeatDuration;
    const mountedAt = performance.now();
    const navigation = performance.getEntriesByType("navigation")[0];
    const useFirstPaint = firstEntry && navigation && new URL(navigation.name).pathname === location.pathname;
    firstEntry = false;
    let began = mountedAt;
    let gate: number | undefined;
    let readySince: number | undefined;
    let waitCounter = 0;
    let fontsReady = false, logoReady = false;
    const faces = [...document.fonts].filter(face => !face.family.includes("Fallback"));
    void Promise.allSettled(faces.map(face => face.load())).then(() => { fontsReady = true; });
    void element.querySelector("img")!.decode().catch(() => {}).then(() => { logoReady = true; });

    const motion = { gather: 0, disperse: 0, figure: 0, opacity: 0, mark: reduced ? 1 : 0, reveal: 0, seek: 0 };
    const master = gsap.timeline({ paused: true, defaults: { ease: "none" } });
    master.to(motion, { opacity: .37, duration: .5 }, preRoll)
      .to(motion, { gather: 1, duration: 1.9 }, 1.1)
      .to(motion, { opacity: 1, duration: 1.48 }, 1.1)
      .to(motion, { mark: 1, duration: .42 }, 2.58)
      .to(motion, { opacity: .85, duration: .42 }, 2.58)
      .to(motion, { mark: 0, duration: .18 }, 4.2)
      .to(motion, { disperse: 1, duration: .5 }, 4.2)
      .to(motion, { figure: 1, duration: 1.3 }, 4.7)
      .to(motion, { reveal: 1, opacity: 0, duration: .4, ease: "power1.inOut" }, 6);
    // Alternate tails share the paused master. Only the selected range is sampled.
    const stillAt = 7, skipAt = 9;
    master.fromTo(motion, { reveal: 0 }, { reveal: 1, duration: 1.2, ease: "power1.inOut", immediateRender: false }, stillAt);

    let frame: (() => void) | undefined;
    let deadline: number | undefined;
    let stage: Experience | null = null;
    let dust = current.current.experience?.dust;
    let still = reduced;
    let leg = "";
    let cutAt: number | undefined;
    let lastTime = 0;
    let lastCounter = -1;
    let logoValue = -1;

    function showCounter(value: number) {
      const next = Math.floor(value);
      if (next === lastCounter) return;
      lastCounter = next;
      counter.current!.textContent = String(next).padStart(3, "0");
    }

    function onKey(event: KeyboardEvent) {
      if (event.key.toLowerCase() === "l" && !event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey)
        debug.current!.hidden = !debug.current!.hidden;
    }

    let released = false;
    function releasePage() {
      if (released) return;
      released = true;
      release();
      nodes.forEach((node, i) => { node.inert = inert[i]; });
    }

    function finish() {
      releasePage();
      performance.mark("calibration:released");
      setDone(true);
      if (cutAt === undefined) {
        try { sessionStorage.setItem(key, "1"); } catch { /* Storage is optional. */ }
      }
    }

    function wakeAt(time: number) {
      window.clearTimeout(deadline);
      deadline = window.setTimeout(() => {
        frame?.();
        paint();
      }, Math.max(0, Math.ceil(time - performance.now())));
    }

    function paint() {
      if (released) return;
      const now = performance.now();
      const ready = current.current;
      if (useFirstPaint && gate === undefined) {
        const paint = performance.getEntriesByName("first-contentful-paint", "paint")[0]?.startTime;
        if (paint !== undefined) began = paint;
      }
      const elapsed = (now - began) / 1000;
      const assetsReady = (ready.experience || ready.failed) && fontsReady && logoReady &&
        (reduced || ready.failed || resolveLogo.current);
      if (assetsReady) readySince ??= now;
      else readySince = undefined;
      if (gate === undefined && readySince !== undefined && (reduced || elapsed >= preRoll / rate)) {
        gate = Math.max(reduced ? 0 : preRoll / rate, (readySince - began) / 1000);
        performance.mark("calibration:gate", { startTime: began + gate * 1000 });
        stage = ready.experience;
        dust = stage?.dust;
        still = reduced || !dust;
        element.dataset.still = String(still);
        // The same playhead can finish from a timer if the compositor delays
        // the last animation frame. No other beat uses the deadline.
        if (still || mode !== "hold") wakeAt(began + (gate + (still ? 1.2 : (fullDuration - preRoll) / rate)) * 1000);
        if (stage) {
          stage.settleIntroClock();
          stage.introActive = true;
          stage.requestFrame();
        }
      }

      if (gate === undefined) {
        if (elapsed > preRoll / rate) {
          const assetProgress = ready.failed ? 1 : (ready.assets + Number(fontsReady) + Number(logoReady)) / 5;
          waitCounter = Math.min(12 * clamp(assetProgress), 12 * clamp((elapsed - preRoll / rate) / 1.2));
          showCounter(waitCounter);
        }
        if (!debug.current!.hidden) debug.current!.textContent = `${siteCopy.loaderBeats[0]} / ${elapsed.toFixed(2)}s`;
        frame = nextFrame(paint);
        return;
      }

      const t = still ? Math.min(1.2, elapsed - gate) :
        Math.min(mode === "hold" ? 3.3 : fullDuration, preRoll + (elapsed - gate) * rate);
      const skipTime = cutAt === undefined ? 0 : (now - cutAt) / 1000;
      lastTime = t;
      if (cutAt !== undefined) {
        master.time(skipAt + Math.min(.9, skipTime));
      } else {
        master.time(still ? stillAt + t : t);
        if (dust && !still) {
          const next = t < 4.2 ? "logo" : t < 4.7 ? "plume" : "figure";
          if (next !== leg) {
            if (next === "logo") dust.scrub("introCloud", "logo", () => motion.gather, "center");
            if (next === "plume") dust.scrub("logo", "plume", () => motion.disperse, "edge");
            if (next === "figure") dust.scrub("plume", "figure", () => motion.figure, "edge");
            leg = next;
          }
          dust.introTime = t;
          dust.ambientDrift = (1 - clamp(motion.gather * 1.8)) * 24;
          dust.logoColor = next === "logo" ? motion.gather : next === "plume" ? 1 - motion.disperse : 0;
          dust.amplitude = Math.min(innerWidth * .10, 105);
        }
      }

      const reveal = motion.reveal;
      if (dust && !still) {
        dust.opacity = motion.opacity;
        dust.departure = reveal;
        dust.skipProgress = motion.seek;
      }
      if (stage && stage.reveal !== (still ? 1 : reveal)) stage.reveal = still ? 1 : reveal;
      const mark = still ? 1 - reveal : motion.mark;
      if (mark !== logoValue) {
        resolveLogo.current?.(still ? 1 : mark);
        element.style.setProperty("--mark", String(still ? mark : 1));
        logoValue = mark;
      }
      element.toggleAttribute("data-slice", !still && cutAt === undefined && t >= 3.5 && t < 3.6);
      html.style.setProperty("--entry", String(reveal));
      const timelineProgress = clamp(still ? t / 1.2 : (t - preRoll) / (3 - preRoll));
      const realProgress = clamp(still ? (elapsed - gate) / 1.2 : (elapsed - gate) * rate / (3 - preRoll));
      showCounter(waitCounter + (100 - waitCounter) * Math.min(realProgress, timelineProgress));
      element.toggleAttribute("data-can-skip", !still && cutAt === undefined && elapsed >= 1.5 && t >= 1.5 && (fullDuration - t) / rate >= .9);
      if (!debug.current!.hidden) {
        const beat = cutAt !== undefined ? siteCopy.skip : still ? siteCopy.loaderSoftFade : siteCopy.loaderBeats[beats.findLastIndex(time => t >= time)];
        debug.current!.textContent = `${beat} / ${elapsed.toFixed(2)}s`;
      }
      if (cutAt !== undefined ? skipTime >= .9 : t >= (still ? 1.2 : fullDuration)) finish();
      else frame = nextFrame(paint);
    }

    skip.current = () => {
      if (!element.hasAttribute("data-can-skip") || cutAt !== undefined) return;
      cutAt = performance.now();
      wakeAt(cutAt + 900);
      element.removeAttribute("data-can-skip");
      const from = { ...motion };
      // Truncate the pending full run and continue from the currently rendered dust.
      master.clear();
      master.fromTo(motion, from, { mark: 0, opacity: Math.max(.85, from.opacity), seek: 1,
        duration: .5, ease: "power2.inOut", immediateRender: false }, skipAt)
        .to(motion, { reveal: 1, opacity: 0, duration: .4, ease: "power1.inOut" }, skipAt + .5);
      if (dust) dust.introTime = lastTime;
    };

    frame = nextFrame(paint);
    document.addEventListener("keydown", onKey);
    return () => {
      frame?.();
      window.clearTimeout(deadline);
      master.kill();
      skip.current = null;
      document.removeEventListener("keydown", onKey);
      html.style.removeProperty("--entry");
      releasePage();
      if (stage) {
        stage.introActive = false;
        stage.reveal = 1;
        stage.requestFrame();
      }
      if (dust) {
        dust.opacity = dust.departure = dust.skipProgress = 0;
        dust.introTime = undefined;
        dust.ambientDrift = 0;
      }
    };
  }, [done, reduced]);

  if (done) return null;
  return <div className="calibration" ref={root} style={{ "--calibration-logo": `url(${artwork.logo.src})` } as CSSProperties}>
    <div className="calibration-ground" />
    <DustImage className="calibration-logo" controlled={resolveLogo} fallback={artwork.logo.src} fit="contain"
      imageProps={{ alt: artwork.logo.alt, loading: "eager" }} />
    <div className="calibration-readout label">
      <span role="status" aria-live="polite">{siteCopy.calibrating}</span>
      <output ref={counter} aria-hidden="true">000</output>
    </div>
    <button className="calibration-skip label" onClick={() => skip.current?.()}>{siteCopy.skip}</button>
    <div className="calibration-debug label" ref={debug} hidden aria-hidden="true" />
  </div>;
}

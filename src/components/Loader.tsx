"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import gsap from "gsap";
import { artwork, siteCopy } from "@/content/content";
import type { Experience } from "@/gl/Experience";
import { useReducedMotion } from "@/lib/motion";
import { lockScroll, nextFrame } from "@/lib/scroll";
import { DustImage } from "./DustImage";

const fullDuration = 5.3;
const preRoll = .6;
const handoffAt = 5.1;
const clamp = gsap.utils.clamp(0, 1);
const beats = [0, .6, 1.1, 3, 4.2, 4.65, 5.1];
const TEDX_SPLIT = 45.83;
const MAX_SLICE_LAYERS = 10;
const OVERSHOOT_SPAN = .14;
const OVERSHOOT_PEAK = .22;

type GlitchOptions = {
  duration: number;
  sliceCount: number;
  velocity: number;
  minHeight: number;
  maxHeight: number;
  maxOffset: number;
  shakeAmplitude: number;
  squashX: number;
  squashY: number;
  flashCount: number;
  spanStart: number;
  spanEnd: number;
  peakAt: number;
  rogueMultiplier: number;
};

const GLITCH_TEDX: GlitchOptions = {
  duration: 420,
  sliceCount: 0,
  velocity: 24,
  minHeight: .03,
  maxHeight: .2,
  maxOffset: 0,
  shakeAmplitude: .06,
  squashX: .18,
  squashY: .26,
  flashCount: 2,
  spanStart: .08,
  spanEnd: .92,
  peakAt: .35,
  rogueMultiplier: 1,
};

const GLITCH_FULL: GlitchOptions = {
  duration: 350,
  sliceCount: MAX_SLICE_LAYERS,
  velocity: 26,
  minHeight: .02,
  maxHeight: .2,
  maxOffset: 18,
  shakeAmplitude: .04,
  squashX: 0,
  squashY: 0,
  flashCount: 1,
  spanStart: .05,
  spanEnd: .9,
  peakAt: .3,
  rogueMultiplier: 3.5,
};

type SliceStep = { opacity: string; transform: string; clipPath: string };
type GlitchSequence = {
  steps: number;
  shake: string[];
  drop: number[];
  slices: SliceStep[][];
};

function glitchEnvelope(o: GlitchOptions, t: number): number {
  if (t < o.spanStart) return 0;
  const span = o.spanEnd - o.spanStart;
  if (t > o.spanEnd) {
    const tail = (t - o.spanEnd) / (span * OVERSHOOT_SPAN);
    return tail < 1 ? -OVERSHOOT_PEAK * (1 - tail) : 0;
  }
  const peak = o.spanStart + span * o.peakAt;
  return t < peak
    ? (t - o.spanStart) / (peak - o.spanStart)
    : (o.spanEnd - t) / (o.spanEnd - peak);
}

function buildGlitchSequence(o: GlitchOptions, maxX: number, initialSeed: number): GlitchSequence {
  let seed = initialSeed >>> 0;
  const nextRand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const jolt = (t: number) => (nextRand() - .5) * 2 * glitchEnvelope(o, t);
  const band = () => {
    const heightRatio = nextRand();
    const h = o.minHeight + heightRatio * (o.maxHeight - o.minHeight);
    const y = nextRand() * (1 - h);
    const top = (y * 100).toFixed(2);
    const bot = ((y + h) * 100).toFixed(2);
    return {
      path: `polygon(0% ${top}%, ${maxX}% ${top}%, ${maxX}% ${bot}%, 0% ${bot}%)`,
      heightRatio,
    };
  };
  const steps = Math.max(1, Math.floor((o.velocity * o.duration) / 1000) + 1);
  const peakStep = Math.round(steps * (o.spanStart + (o.spanEnd - o.spanStart) * o.peakAt));
  const rogue = Math.floor(nextRand() * o.sliceCount);

  const shake: string[] = [];
  const drop: number[] = [];
  const flashSteps = new Set<number>([peakStep]);
  if (o.flashCount > 1) flashSteps.add(Math.max(1, peakStep - 2));
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const e = glitchEnvelope(o, t);
    const x = jolt(t) * o.shakeAmplitude * 100;
    const y = jolt(t) * o.shakeAmplitude * 100;
    const sx = 1 + jolt(t) * o.squashX;
    const sy = 1 - jolt(t) * o.squashY;
    shake.push(
      o.squashX || o.squashY
        ? `translate3d(${x.toFixed(2)}%,${y.toFixed(2)}%,0) scale(${sx.toFixed(3)},${sy.toFixed(3)})`
        : `translate3d(${x.toFixed(2)}%,${y.toFixed(2)}%,0)`,
    );
    drop.push(flashSteps.has(i) ? 0 : o.flashCount > 1 && Math.abs(e) > .45 && nextRand() < .25 ? .25 : 1);
  }

  const slices: SliceStep[][] = [];
  for (let index = 0; index < MAX_SLICE_LAYERS; index++) {
    const threshold = ((index + 1) / (o.sliceCount + 1)) * .9;
    const push = index === rogue ? o.maxOffset * o.rogueMultiplier : o.maxOffset;
    const frames: SliceStep[] = [];
    for (let i = 0; i < steps; i++) {
      if (index >= o.sliceCount) {
        frames.push({ opacity: "0", transform: "none", clipPath: "none" });
        continue;
      }
      const t = i / steps;
      const e = glitchEnvelope(o, t);
      if (Math.abs(e) < threshold) {
        const flicker = index === 0 && nextRand() < .035;
        if (!flicker) {
          frames.push({ opacity: "0", transform: "none", clipPath: "none" });
          continue;
        }
        const b = band();
        frames.push({
          opacity: "1",
          transform: `translate3d(${((nextRand() - .5) * o.maxOffset * .3).toFixed(2)}%,0,0)`,
          clipPath: b.path,
        });
        continue;
      }
      const b = band();
      const scale = .35 + b.heightRatio * .65;
      frames.push({
        opacity: "1",
        transform: `translate3d(${(jolt(t) * push * scale).toFixed(2)}%,0,0)`,
        clipPath: b.path,
      });
    }
    slices.push(frames);
  }
  return { steps, shake, drop, slices };
}

export function Loader({ experience, failed }: { experience: Experience | null; failed: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const glitch = useRef<HTMLDivElement>(null);
  const glitchBase = useRef<HTMLSpanElement>(null);
  const glitchLayers = useRef<(HTMLSpanElement | null)[]>([]);
  const debug = useRef<HTMLDivElement>(null);
  const resolveLogo = useRef<((value: number) => void) | null>(null);
  const skip = useRef<() => void>(null);
  const current = useRef({ experience, failed });
  const [done, setDone] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    current.current = { experience, failed };
    if (done && experience) experience.reveal = 1;
  }, [experience, failed, done]);

  useEffect(() => {
    if (done) return;
    const element = root.current!;
    const html = document.documentElement;
    const release = lockScroll();
    const nodes = document.querySelectorAll<HTMLElement>("[data-site-header], #hero, main > div:nth-child(2)");
    const inert = Array.from(nodes, node => node.inert);
    nodes.forEach(node => { node.inert = true; });

    const mode = new URLSearchParams(location.search).get("loader");
    const rate = mode === "slow" ? .5 : 1;
    let began: number | undefined;
    let fontsReady = false, logoReady = false;
    void document.fonts.ready.then(() => { fontsReady = true; });
    void element.querySelector("img")!.decode().catch(() => { }).then(() => { logoReady = true; });

    const motion = { gather: 0, figure: 0, opacity: 0, mark: reduced ? 1 : 0, reveal: 0, seek: 0, page: 0 };
    const master = gsap.timeline({ paused: true, defaults: { ease: "none" } });
    master.to(motion, { opacity: .37, duration: .5 }, preRoll)
      .to(motion, { gather: 1, duration: 1.9 }, 1.1)
      .to(motion, { opacity: 1, duration: 1.48 }, 1.1)
      .to(motion, { mark: 1, duration: .42 }, 2.58)
      .to(motion, { opacity: .85, duration: .42 }, 2.58)
      .to(motion, { mark: 0, duration: .12 }, 4.2)
      .to(motion, { figure: 1, duration: .78 }, 4.2)
      .to(motion, { reveal: 1, duration: .55 }, 4.42)
      .to(motion, { opacity: 0, duration: .24 }, 4.78)
      .to(motion, { page: 1, duration: .2, ease: "power1.inOut" }, handoffAt);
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
    let logoValue = -1;
    let lastGlitchKey = "";
    let pageRevealed = false;
    const tedxGlitch = buildGlitchSequence(GLITCH_TEDX, TEDX_SPLIT, 1337);
    const fullGlitch = buildGlitchSequence(GLITCH_FULL, 100, 7331);

    function applyGlitch(t: number, active: boolean, markAlpha: number) {
      const host = glitch.current!;
      const base = glitchBase.current!;
      if (!active) {
        if (!lastGlitchKey) return;
        lastGlitchKey = "";
        element.removeAttribute("data-slice");
        element.removeAttribute("data-slice-part");
        host.hidden = true;
        base.style.transform = "none";
        base.style.opacity = "1";
        for (const layer of glitchLayers.current) {
          if (!layer) continue;
          layer.style.opacity = "0";
          layer.style.transform = "none";
          layer.style.clipPath = "none";
        }
        return;
      }
      const part = t < 3.0 ? "tedx" : "all";
      const seq = part === "tedx" ? tedxGlitch : fullGlitch;
      const start = part === "tedx" ? 2.58 : 3.35;
      const span = part === "tedx" ? .42 : .35;
      const phase = Math.min(.9999, Math.max(0, (t - start) / span));
      const step = Math.min(seq.steps - 1, Math.floor(phase * seq.steps));
      const key = `${part}:${step}:${part === "tedx" ? markAlpha.toFixed(2) : "1"}`;
      if (key === lastGlitchKey) return;
      lastGlitchKey = key;
      element.setAttribute("data-slice", "");
      element.setAttribute("data-slice-part", part);
      host.hidden = false;
      base.style.transform = seq.shake[step];
      base.style.opacity = String(seq.drop[step] * (part === "tedx" ? markAlpha : 1));
      glitchLayers.current.forEach((layer, i) => {
        if (!layer) return;
        const frame = seq.slices[i][step];
        layer.style.opacity = frame.opacity;
        layer.style.transform = frame.transform;
        layer.style.clipPath = frame.clipPath;
      });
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
      if (began === undefined) {
        if (!(ready.experience || ready.failed) || !fontsReady || !logoReady ||
          (!reduced && !ready.failed && !resolveLogo.current)) {
          frame = nextFrame(paint);
          return;
        }
        began = now;
        performance.mark("calibration:visible", { startTime: now });
        html.dataset.calibrationRunning = "1";
        stage = ready.experience;
        dust = stage?.dust;
        still = reduced || !dust;
        element.dataset.still = String(still);
        // Wake the same playhead at the hand-off if the compositor stalls RAF.
        if (still || mode !== "hold") wakeAt(began + (still ? 1.2 : handoffAt / rate) * 1000);
        if (stage) {
          stage.settleIntroClock();
          stage.introActive = true;
          stage.requestFrame();
        }
      }

      const elapsed = (now - began) / 1000;
      const t = still ? Math.min(1.2, elapsed) : Math.min(mode === "hold" ? 3.3 : fullDuration, elapsed * rate);
      const skipTime = cutAt === undefined ? 0 : (now - cutAt) / 1000;
      lastTime = t;
      if (cutAt !== undefined) {
        master.time(skipAt + Math.min(.9, skipTime));
      } else {
        master.time(still ? stillAt + t : t);
        if (dust && !still) {
          const next = t < 4.2 ? "logo" : "introFigure";
          if (next !== leg) {
            if (next === "logo") dust.scrub("introCloud", "logo", () => motion.gather, "center");
            else dust.scrub("logo", "introFigure", () => motion.figure, "edge");
            leg = next;
          }
          dust.introTime = t;
          dust.ambientDrift = (1 - clamp(motion.gather * 1.8)) * 24;
          dust.logoColor = next === "logo" ? motion.gather : 1 - motion.figure;
          dust.amplitude = Math.min(innerWidth * .10, 105);
        }
      }

      const reveal = motion.reveal;
      if (dust && !still) {
        dust.opacity = motion.opacity;
        dust.flightReveal = reveal;
        dust.departure = motion.page;
        dust.skipProgress = motion.seek;
      }
      if (stage && stage.reveal !== (still ? 1 : reveal)) stage.reveal = still ? 1 : reveal;
      const mark = still ? 1 - reveal : motion.mark;
      if (mark !== logoValue) {
        resolveLogo.current?.(still || mark > 0 ? 1 : 0);
        element.style.setProperty("--mark", String(mark));
        logoValue = mark;
      }
      const glitching = !still && cutAt === undefined && ((t >= 2.58 && t < 3.0) || (t >= 3.35 && t < 3.7));
      applyGlitch(t, glitching, mark);
      const pageProgress = still ? reveal : motion.page;
      html.style.setProperty("--entry", String(pageProgress));
      if (stage && stage.entry !== pageProgress) {
        stage.entry = pageProgress;
        stage.requestFrame();
      }
      if (!pageRevealed && (still ? reveal > 0 : cutAt === undefined ? t >= handoffAt : skipTime >= .7)) {
        pageRevealed = true;
        delete html.dataset.loading;
        performance.mark("calibration:nav-drop");
        stage?.beginAttentionField(now);
        if (!still) wakeAt(cutAt === undefined ? began + fullDuration * 1000 / rate : cutAt + 900);
      }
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
      wakeAt(cutAt + 700);
      element.removeAttribute("data-can-skip");
      const from = { ...motion };
      // Truncate the pending full run and continue from the currently rendered dust.
      master.clear();
      master.fromTo(motion, from, {
        mark: 0, opacity: Math.max(.85, from.opacity), seek: 1,
        duration: .5, ease: "power2.inOut", immediateRender: false
      }, skipAt)
        .to(motion, { reveal: 1, opacity: 0, duration: .4, ease: "power1.inOut" }, skipAt + .5)
        .to(motion, { page: 1, duration: .2, ease: "power1.inOut" }, skipAt + .7);
      if (dust) dust.introTime = lastTime;
    };

    function restore(event: PageTransitionEvent) {
      if (event.persisted && !released) {
        delete html.dataset.loading;
        stage ??= current.current.experience;
        finish();
      }
    }

    frame = nextFrame(paint);
    window.addEventListener("pageshow", restore);
    document.addEventListener("keydown", onKey);
    return () => {
      frame?.();
      window.clearTimeout(deadline);
      master.kill();
      skip.current = null;
      window.removeEventListener("pageshow", restore);
      document.removeEventListener("keydown", onKey);
      delete html.dataset.calibrationRunning;
      html.style.removeProperty("--entry");
      releasePage();
      if (stage) {
        stage.introActive = false;
        stage.entry = 1;
        stage.reveal = 1;
        stage.requestFrame();
      }
      if (dust) {
        dust.opacity = dust.departure = dust.skipProgress = dust.flightReveal = 0;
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
    <div className="calibration-glitch" ref={glitch} hidden aria-hidden="true">
      <span className="calibration-glitch-base" ref={glitchBase} />
      {Array.from({ length: MAX_SLICE_LAYERS }, (_, i) => (
        <span key={i} className="calibration-glitch-layer" ref={el => { glitchLayers.current[i] = el; }} />
      ))}
    </div>
    <button className="calibration-skip label" onClick={() => skip.current?.()}>{siteCopy.skip}</button>
    <div className="calibration-debug label" ref={debug} hidden aria-hidden="true" />
  </div>;
}

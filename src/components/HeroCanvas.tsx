"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { usePathname } from "next/navigation";
import { useReducedMotion } from "@/lib/motion";
import type { Experience } from "@/gl/Experience";

import { siteCopy } from "@/content/content";
import { Loader } from "./Loader";

// Fetch the renderer while the home page hydrates. Asset readiness still gates playback.
const startupRenderer = typeof window !== "undefined" && location.pathname === "/"
  ? import("@/gl/Experience").catch(() => undefined)
  : undefined;

declare global {
  interface Window {
    captureHeroFrame?: Experience["capture"];
  }
}

export function PersistentStage({ className }: { className: string }) {
  const path = usePathname();
  const [mounted, setMounted] = useState(process.env.NODE_ENV !== "development");
  useLayoutEffect(() => {
    setMounted(process.env.NODE_ENV !== "development" || new URLSearchParams(location.search).get("debug") !== "hero");
  }, []);
  if (process.env.NODE_ENV === "development" && !mounted) return null;
  return <HomeStage className={className} active={path === "/"} />;
}

function HomeStage({ className, active }: { className: string; active: boolean }) {
  const [documentIntro, setDocumentIntro] = useState(() => active &&
    (typeof document === "undefined" ||
      // Some privacy settings hide the page's own marks. Without this the server's loader would never be taken down.
      document.documentElement.dataset.loading === "1" ||
      (performance.getEntriesByName("calibration:document").length > 0 &&
        performance.getEntriesByName("calibration:released").length === 0)));

  useLayoutEffect(() => {
    const html = document.documentElement;
    if (!active) {
      setDocumentIntro(false);
      delete html.dataset.loading;
      return;
    }
    // Hydration recovery can replace <html> and lose the pre-paint attribute.
    if (documentIntro && !performance.getEntriesByName("calibration:nav-drop").length) {
      html.dataset.loading = "1";
    }
  }, [active, documentIntro]);
  return <HeroCanvas className={className} active={active} intro={documentIntro} />;
}

export function HeroCanvas({ debug = false, className, active = true, intro = false }: { debug?: boolean; className: string; active?: boolean; intro?: boolean }) {
  const [ready, setReady] = useState<Experience | null>(null);
  const [failed,setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const dissolve = useRef({ value: 0 });
  const experience = useRef<Experience>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!active) return;
    const element = canvas.current!;
    const plane = debug ? element : document.getElementById("hero-plane")!;
    let disposed = false;
    let instance: Experience | undefined;
    setReady(null);
    setFailed(false);

    const start = async () => {
      const { Experience } = await startupRenderer ?? await import("@/gl/Experience");
      if (disposed) return;
      instance = new Experience(element, plane, debug ? undefined : document.getElementById("theme")!);
      instance.dissolve = dissolve.current.value;
      instance.onUnavailable = () => { if (!disposed) setFailed(true); };
      instance.baseline = !debug;
      experience.current = instance;
      await instance.start(intro, !debug);
      // Only the loader needs it.
      if (!disposed && intro) setReady(instance);
      if (debug && !disposed) window.captureHeroFrame = instance.capture.bind(instance);
    };

    const launch = () => {
      void start().catch((error: unknown) => {
        if (disposed) return;
        instance?.destroy();
        experience.current = null;
        setFailed(true);
        console.error(error);
      });
    };
    launch();

    return () => {
      disposed = true;
      instance?.destroy();
      experience.current = null;
      // The canvas outlives the page, so its state must not hold on to the page's elements.
      setReady(null);
      if (debug) delete window.captureHeroFrame;
    };
  }, [debug, active, intro]);

  useEffect(() => {
    if (debug || !active) return;
    const state = dissolve.current;
    const hero = document.getElementById("hero")!;
    if (reduced) {
      state.value = 0;
      if (experience.current) experience.current.dissolve = 0;
      return;
    }
    let written = NaN;
    const trigger = gsap.fromTo(state, { value: 0 }, {
      value: 1,
      ease: "none",
      onUpdate: () => {
        if (experience.current) experience.current.dissolve = state.value;
        // The styles that read it are spent at .36, long before the hero has left.
        const erosion = Math.min(.36, state.value);
        if (erosion !== written) hero.style.setProperty("--erosion", String(written = erosion));
        const phase = state.value <= 0 ? undefined : state.value < .36 ? "leaving" : "gone";
        if (phase === hero.dataset.erosion) return;
        if (phase) hero.dataset.erosion = phase;
        else delete hero.dataset.erosion;
      },
      scrollTrigger: {
        trigger: "#hero",
        start: "top top",
        end: "bottom top",
        scrub: true,
      },
    });
    return () => {
      trigger.scrollTrigger?.kill();
      trigger.kill();
      hero.style.removeProperty("--erosion");
      hero.removeAttribute("data-erosion");
    };
  }, [debug, reduced, active]);

  return <>
    <canvas data-hero-canvas ref={canvas} className={className} hidden={!active} aria-hidden="true" aria-label={siteCopy.heroArtwork} />
    {active && intro && <Loader experience={ready} failed={failed} />}
  </>;
}

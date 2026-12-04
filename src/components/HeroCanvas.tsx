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
  return <HomeStage className={className} active={path === "/"} merch={path === "/merch"} />;
}

function HomeStage({ className, active, merch }: { className: string; active: boolean; merch: boolean }) {
  const [documentIntro, setDocumentIntro] = useState(() => active &&
    (typeof document === "undefined" ||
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
  return <HeroCanvas className={className} active={active} merch={merch} intro={documentIntro} />;
}

export function HeroCanvas({ debug = false, className, active = true, merch = false, intro = false }: { debug?: boolean; className: string; active?: boolean; merch?: boolean; intro?: boolean }) {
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
      if (!debug) instance.baseline = {
        section: document.getElementById("about")!,
        field: document.getElementById("baseline-field")!,
        dock: document.getElementById("ruler-dock")!,
        subjects: document.getElementById("speakers")!,
        archive: document.getElementById("journey")!,
      };
      if (!debug) instance.finale = {
        head: document.querySelector<HTMLElement>("[data-team-exit-head]")!,
        tickets: document.getElementById("tickets")!,
        footer: document.getElementById("footer")!,
        lattice: document.getElementById("footer-lattice")!,
        border: document.getElementById("ticket-border")!,
      };
      experience.current = instance;
      await instance.start(intro, !debug);
      if (!disposed) setReady(instance);
      if (debug && !disposed) window.captureHeroFrame = instance.capture.bind(instance);
    };

    void start().catch((error: unknown) => {
      if (disposed) return;
      instance?.destroy();
      experience.current = null;
      setFailed(true);
      console.error(error);
    });

    return () => {
      disposed = true;
      instance?.destroy();
      experience.current = null;
      if (debug) delete window.captureHeroFrame;
    };
  }, [debug, active, intro]);

  useEffect(() => {
    if (!merch || reduced) return;
    const element = canvas.current!;
    const mark = document.querySelector<HTMLElement>("[data-footer-wordmark]");
    if (!mark) return;
    let disposed = false;
    let stop: (() => void) | undefined;
    void import("@/gl/FooterDust").then(({ FooterDust }) => {
      if (disposed) return;
      const gl = element.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance" });
      if (!gl) return;
      const dust = new FooterDust(gl, mark, () => schedule(), true);
      const schedule = dust.mountStandalone(element);
      schedule();
      stop = () => {
        dust.destroy();
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      };
    }).catch(() => {});
    return () => { disposed = true; stop?.(); };
  }, [merch, reduced]);

  useEffect(() => {
    if (debug || !active) return;
    const state = dissolve.current;
    const hero = document.getElementById("hero")!;
    if (reduced) {
      state.value = 0;
      if (experience.current) experience.current.dissolve = 0;
      return;
    }
    const trigger = gsap.fromTo(state, { value: 0 }, {
      value: 1,
      ease: "none",
      onUpdate: () => {
        if (experience.current) experience.current.dissolve = state.value;
        hero.style.setProperty("--erosion", String(state.value));
        hero.toggleAttribute("data-erosion", state.value > 0);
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
    <canvas data-hero-canvas ref={canvas} className={className} hidden={!active && (!merch || reduced)} data-merch-dust={merch ? "" : undefined} aria-hidden="true" aria-label={siteCopy.heroArtwork} />
    {active && intro && <Loader experience={ready} failed={failed} />}
  </>;
}

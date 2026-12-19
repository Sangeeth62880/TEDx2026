"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { usePathname } from "next/navigation";
import { anomalyX } from "@/lib/anomalyX";
import { useReducedMotion } from "@/lib/motion";
import type { Experience } from "@/gl/Experience";
import type { DenseElement } from "@/lib/blankCheck";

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
  return <HomeStage className={className} active={path === "/"} tickets={path === "/tickets"} />;
}

function HomeStage({ className, active, tickets }: { className: string; active: boolean; tickets: boolean }) {
  const [documentIntro, setDocumentIntro] = useState(() => active &&
    (typeof document === "undefined" ||
      (performance.getEntriesByName("calibration:document").length > 0 &&
        performance.getEntriesByName("calibration:released").length === 0)));

  useLayoutEffect(() => {
    const html = document.documentElement;
    if (!active) {
      setDocumentIntro(false);
      if (!html.hasAttribute("data-ticket-boot")) delete html.dataset.loading;
      return;
    }
    // Hydration recovery can replace <html> and lose the pre-paint attribute.
    if (documentIntro && !performance.getEntriesByName("calibration:nav-drop").length) {
      html.dataset.loading = "1";
    }
  }, [active, documentIntro]);
  return <HeroCanvas className={className} active={active} tickets={tickets} intro={documentIntro} />;
}

export function HeroCanvas({ debug = false, className, active = true, tickets = false, intro = false }: { debug?: boolean; className: string; active?: boolean; tickets?: boolean; intro?: boolean }) {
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
      if (!disposed) setReady(instance);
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
    const pause = () => {
      if (document.documentElement.hasAttribute("data-ticket-lock")) instance?.pauseForRoute(true);
    };
    const resume = () => instance?.pauseForRoute(false);
    // Building the renderer takes long enough to swallow a 450 ms grid wave, so it waits for the page to show.
    if (document.documentElement.matches("[data-ticket-lock], [data-route-wave]")) {
      window.addEventListener("route:revealed", launch, { once: true });
    } else launch();
    window.addEventListener("route:leaving", pause);
    window.addEventListener("route:cancelled", resume);

    return () => {
      window.removeEventListener("route:revealed", launch);
      window.removeEventListener("route:leaving", pause);
      window.removeEventListener("route:cancelled", resume);
      disposed = true;
      instance?.destroy();
      experience.current = null;
      if (debug) delete window.captureHeroFrame;
    };
  }, [debug, active, intro]);

  useEffect(() => {
    if (!tickets) return;
    const element = canvas.current!;
    let disposed = false;
    let started = false;
    let stop: (() => void) | undefined;
    function start() {
      if (started || disposed) return;
      started = true;
      void import("@/gl/TicketField").then(({ connectTicketField }) => {
        if (!disposed) stop = connectTicketField(element);
      }).catch(() => {});
    }
    const root = document.documentElement;
    if (root.hasAttribute("data-ticket-boot") || root.hasAttribute("data-route-changing")) {
      window.addEventListener("route:revealed", start, { once: true });
    } else start();
    return () => {
      disposed = true;
      window.removeEventListener("route:revealed", start);
      stop?.();
    };
  }, [tickets]);

  useEffect(() => {
    if (debug || !active) return;
    const state = dissolve.current;
    const hero = document.getElementById("hero")!, plane: DenseElement = document.getElementById("hero-plane")!;
    plane.isDense = true;
    if (reduced) {
      state.value = 0;
      if (experience.current) experience.current.dissolve = 0;
      return;
    }
    const trigger = gsap.fromTo(state, { value: 0 }, {
      value: 1,
      ease: scrolled => anomalyX.erosion(scrolled),
      onUpdate: () => {
        if (experience.current) experience.current.dissolve = state.value;
        hero.style.setProperty("--erosion", String(state.value));
        hero.toggleAttribute("data-erosion", state.value > 0);
        plane.isDense = state.value < .5;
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
    <canvas data-hero-canvas data-blank-ignore ref={canvas} className={className} hidden={!active && !tickets} data-ticket-field={tickets || undefined} aria-hidden="true" aria-label={siteCopy.heroArtwork} />
    {active && intro && <Loader experience={ready} failed={failed} />}
  </>;
}

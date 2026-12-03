"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { usePathname } from "next/navigation";
import { useReducedMotion } from "@/lib/motion";
import { connectGlobalMotion } from "@/lib/scroll";
import type { Experience } from "@/gl/Experience";

import { siteCopy } from "@/content/content";
import { Loader } from "./Loader";

declare global {
  interface Window {
    captureHeroFrame?: Experience["capture"];
  }
}

export function PersistentStage({ className }: { className: string }) {
  const path = usePathname();
  const [mounted, setMounted] = useState(process.env.NODE_ENV !== "development");
  useEffect(() => {
    setMounted(process.env.NODE_ENV !== "development" || new URLSearchParams(location.search).get("debug") !== "hero");
  }, []);
  if (process.env.NODE_ENV === "development" && !mounted) return null;
  return <HeroCanvas className={className} active={path === "/"} />;
}

export function HeroCanvas({ debug = false, className, active = true }: { debug?: boolean; className: string; active?: boolean }) {
  const [touchFirst, setTouchFirst] = useState(false);
  const [ready, setReady] = useState<Experience | null>(null);
  const [assets,setAssets] = useState(0);
  const [failed,setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const dissolve = useRef({ value: 0 });
  const experience = useRef<Experience>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!active) return;
    const element = canvas.current!;
    const plane = debug ? element : document.getElementById("hero-plane")!;
    const disconnect = connectGlobalMotion();
    let disposed = false;
    let instance: Experience | undefined;
    const deferred = !debug && matchMedia("(hover: none) and (pointer: coarse) and (prefers-reduced-motion: no-preference)").matches;
    setTouchFirst(deferred);

    const start = () => import("@/gl/Experience").then(async ({ Experience }) => {
      if (disposed) return;
      instance = new Experience(element, plane);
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
        tickets: document.getElementById("tickets")!,
        footer: document.getElementById("footer")!,
        lattice: document.getElementById("footer-lattice")!,
        border: document.getElementById("ticket-border")!,
      };
      experience.current = instance;
      await instance.start(!debug && !deferred, () => { if (!disposed) setAssets(n => n+1); }, !debug);
      if (deferred) instance.settleIntroClock();
      if (!disposed) setReady(instance);
      if (debug && !disposed) window.captureHeroFrame = instance.capture.bind(instance);
    }).catch((error: unknown) => {
      if (disposed) return;
      instance?.destroy();
      experience.current = null;
      setFailed(true);
      console.error(error);
    });

    const idle = typeof window.requestIdleCallback === "function";
    let task: number | undefined;
    function removeActivation() {
      window.removeEventListener("pointerdown", schedule);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("keydown", onKey);
    }
    function schedule() {
      removeActivation();
      task = idle ? window.requestIdleCallback(start, { timeout: 380 }) : window.setTimeout(start, 0);
    }
    function onKey(event: KeyboardEvent) {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) schedule();
    }
    if (debug) void start();
    else if (deferred) {
      window.addEventListener("pointerdown", schedule, { passive: true });
      window.addEventListener("scroll", schedule, { passive: true });
      window.addEventListener("keydown", onKey);
    } else schedule();
    return () => {
      removeActivation();
      if (task !== undefined) {
        if (idle) window.cancelIdleCallback(task); else window.clearTimeout(task);
      }
      disposed = true;
      instance?.destroy();
      experience.current = null;
      if (debug) delete window.captureHeroFrame;
      disconnect();
    };
  }, [debug, active]);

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
    <canvas ref={canvas} className={className} hidden={!active} aria-hidden="true" aria-label={siteCopy.heroArtwork} />
    {active && !debug && !touchFirst && <Loader experience={ready} assets={assets} failed={failed} />}
  </>;
}

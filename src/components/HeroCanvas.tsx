"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useReducedMotion } from "@/lib/motion";
import { connectGlobalMotion } from "@/lib/scroll";
import type { Experience } from "@/gl/Experience";

declare global {
  interface Window {
    captureHeroFrame?: Experience["capture"];
  }
}

export function HeroCanvas({ debug = false, className }: { debug?: boolean; className: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const dissolve = useRef({ value: 0 });
  const experience = useRef<Experience>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const element = canvas.current!;
    const plane = debug ? element : document.getElementById("hero-plane")!;
    const disconnect = connectGlobalMotion();
    let disposed = false;
    let instance: Experience | undefined;

    import("@/gl/Experience").then(async ({ Experience }) => {
      if (disposed) return;
      instance = new Experience(element, plane);
      instance.dissolve = dissolve.current.value;
      experience.current = instance;
      await instance.start();
      if (debug && !disposed) window.captureHeroFrame = instance.capture.bind(instance);
    }).catch((error: unknown) => {
      if (disposed) return;
      instance?.destroy();
      experience.current = null;
      console.error(error);
    });

    return () => {
      disposed = true;
      instance?.destroy();
      experience.current = null;
      if (debug) delete window.captureHeroFrame;
      disconnect();
    };
  }, [debug]);

  useEffect(() => {
    if (debug) return;
    const state = dissolve.current;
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
    };
  }, [debug, reduced]);

  return <canvas ref={canvas} className={className} aria-hidden="true" />;
}

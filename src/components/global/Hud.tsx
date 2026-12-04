"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { globalCopy } from "@/content/content";
import { motionPriority, prefersReducedMotion } from "@/lib/motion";
import { getScrollSnapshot } from "@/lib/scroll";
import { scrambleText } from "@/lib/scramble";
import styles from "./global.module.css";

export type HudSection = { index: string; name: string };

export function Hud({ firstSection, found }: { firstSection: HudSection; found?: string }) {
  const index = useRef<HTMLSpanElement>(null);
  const name = useRef<HTMLSpanElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const tick = useRef<HTMLSpanElement>(null);
  const stack = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sectionIndex = index.current!;
    const sectionName = name.current!;
    const frameCounter = counter.current!;
    const progress = tick.current!;
    const progressTrack = stack.current!;
    let activeName = sectionName.textContent;
    let stopScramble: (() => void) | undefined;

    function setSection(section: HTMLElement, arrived = false) {
      const next = section.dataset.hudName?.toUpperCase();
      if (!next || (next === activeName && !arrived)) return;
      activeName = next;
      sectionIndex.textContent = section.dataset.hudIndex ?? "";
      stopScramble?.();
      const priority = arrived ? motionPriority.interaction : section.hasAttribute("data-hud-reveal") ? motionPriority.reveal : motionPriority.hud;
      stopScramble = scrambleText(sectionName, next, priority);
    }

    const sections = [...document.querySelectorAll<HTMLElement>("[data-hud-name]")];
    const sectionLine = (section: HTMLElement) => section.hasAttribute("data-hud-reveal") ? 28 : 50;
    const team = sections.find(section => section.id === "team");
    let teamEntry: IntersectionObserver | undefined;
    function observeTeam() {
      if (!team) return;
      teamEntry?.disconnect();
      const centre = Math.floor(innerHeight / 2);
      teamEntry = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) setSection(team);
      }, { rootMargin: `-${centre}px 0px -${innerHeight - centre - 2}px 0px` });
      teamEntry.observe(team);
    }
    observeTeam();
    const triggers = sections.filter(section => section !== team).map((section) => ScrollTrigger.create({
      trigger: section,
      start: `top ${sectionLine(section)}%`,
      end: `bottom ${sectionLine(section)}%`,
      onEnter: () => setSection(section),
      onEnterBack: () => setSection(section),
    }));

    const syncSection = () => {
      const current = sections.findLast((section) => section.getBoundingClientRect().top <= innerHeight * sectionLine(section) / 100);
      if (current) setSection(current);
    };
    const announceArrival = (event: Event) => setSection((event as CustomEvent<HTMLElement>).detail, true);
    window.addEventListener("anchor:arrive", announceArrival);
    ScrollTrigger.addEventListener("refresh", syncSection);
    syncSection();

    let lastTime = -1;
    let lastFrame = -1;
    let lastProgress = -1;
    const update = (time: number) => {
      if (time - lastTime < 1 / 12) return;
      lastTime = time;
      const scroll = getScrollSnapshot();
      const frozen = prefersReducedMotion();
      const frame = frozen ? 0 : Math.max(0, Math.floor(scroll.y / 2) * 2);
      const notch = frozen ? 0 : Math.round(scroll.progress * 120);
      if (frame !== lastFrame) frameCounter.textContent = String(frame).padStart(4, "0");
      if (notch !== lastProgress) {
        progress.style.transform = `translateY(${Math.round(travel * notch / 120)}px)`;
      }
      lastFrame = frame;
      lastProgress = notch;
    };
    let travel = progressTrack.clientHeight - progress.clientHeight;
    const resize = () => {
      travel = progressTrack.clientHeight - progress.clientHeight;
      lastProgress = -1;
      observeTeam();
    };
    window.addEventListener("resize", resize, { passive: true });
    gsap.ticker.add(update);

    return () => {
      window.removeEventListener("anchor:arrive", announceArrival);
      window.removeEventListener("resize", resize);
      gsap.ticker.remove(update);
      ScrollTrigger.removeEventListener("refresh", syncSection);
      teamEntry?.disconnect();
      triggers.forEach((trigger) => trigger.kill());
      stopScramble?.();
    };
  }, []);

  return (
    <div className={`label ${styles.hud}`} aria-hidden="true" data-hud>
      <p className={styles.hudSection} data-hud-section><span ref={index}>{firstSection.index}</span> / <span ref={name}>{firstSection.name.toUpperCase()}</span></p>
      {found && <p className={styles.hudFound}>{found}</p>}
      <p className={styles.hudFrame} data-hud-frame>{globalCopy.frame} <span ref={counter}>0000</span></p>
      <div className={styles.hudTrack} data-hud-track ref={stack}><span ref={tick} /></div>
    </div>
  );
}

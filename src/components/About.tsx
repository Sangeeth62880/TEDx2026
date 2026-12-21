"use client";

import { useEffect, useRef } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { content, siteCopy } from "@/content/content";
import { ANOMALY_X, anomalyX, scanX } from "@/lib/anomalyX";
import { useReducedMotion } from "@/lib/motion";
import { AboutBanner } from "./about/AboutBanner";
import { AnomalyXField } from "./about/AnomalyXField";
import { Journey } from "./Journey";
import { Hud } from "./global/Hud";
import styles from "../../app/foundation.module.css";

/**
 * The statement, word by word, so each rendered line can arrive on its own beat. The name is set bold and its "x" is
 * the copy's single red anomaly.
 */
function Statement({ text }: { text: string }) {
  const words = text.split(/\s+/u);
  const marked = words.findIndex(word => word.startsWith("TEDx"));
  return words.map((word, index) => <span key={index}>
    <span className={styles.lineWord} data-line-word>
      {index === marked ? <b>TED<span className={styles.markX}>x</span>{word.slice(4)}</b> : word}
    </span>{index < words.length - 1 ? " " : ""}
  </span>);
}

export function About() {
  const section = useRef<HTMLElement>(null);
  const hold = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const statement = useRef<HTMLParagraphElement>(null);
  const scan = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  // Shared geometry for the canvas and the dust; re-measured on every ScrollTrigger refresh.
  useEffect(() => {
    const journey = document.getElementById("journey")!;
    anomalyX.elements = {
      section: section.current!, hold: hold.current!, panel: panel.current!,
      hero: document.getElementById("hero")!, journey,
    };
    const measure = () => anomalyX.measure();
    measure();
    ScrollTrigger.addEventListener("refresh", measure);
    const field = new AnomalyXField(canvas.current!, panel.current!, statement.current!, section.current!, reduced);
    return () => {
      ScrollTrigger.removeEventListener("refresh", measure);
      field.destroy();
      anomalyX.elements = undefined;
      anomalyX.measured = undefined;
    };
  }, [reduced]);

  // Text: lines arrive on the clearing's clock (CSS, keyed to data-cleared), one rendered line after another.
  useEffect(() => {
    const root = section.current!, text = statement.current!;
    const { clearing } = ANOMALY_X;
    root.style.setProperty("--about-text-delay", `${clearing.textDelayMs}ms`);
    root.style.setProperty("--about-line-stagger", `${clearing.lineStaggerMs}ms`);
    if (reduced) {
      root.dataset.reduced = "";
      const seen = new IntersectionObserver(([entry]) => root.toggleAttribute("data-visible", entry.isIntersecting), { threshold: .15 });
      seen.observe(root);
      return () => { seen.disconnect(); delete root.dataset.reduced; root.removeAttribute("data-visible"); };
    }
    const words = [...text.querySelectorAll<HTMLElement>("[data-line-word]")];
    let debounce: ReturnType<typeof setTimeout> | undefined;
    const group = () => {
      // Rendered lines from the words' layout positions (read on resize only).
      let line = -1, top = -Infinity;
      for (const word of words) {
        if (word.offsetTop > top + 2) { line++; top = word.offsetTop; }
        word.style.setProperty("--i", String(line));
      }
    };
    group();
    const resize = new ResizeObserver(() => {
      clearTimeout(debounce);
      debounce = setTimeout(group, ANOMALY_X.resizeDebounceMs);
    });
    resize.observe(text);
    return () => {
      clearTimeout(debounce);
      resize.disconnect();
      words.forEach(word => word.style.removeProperty("--i"));
    };
  }, [reduced]);

  // Outro: a red scan line crosses the screen left to right as Journey rises into place. About stays to its right,
  // Journey shows to its left, so the archive is uncovered where the line has passed. A function of the scroll
  // position (one ScrollTrigger), so it reverses exactly; geometry is read on refresh only.
  useEffect(() => {
    if (reduced) return;
    const about = hold.current!, line = scan.current!, journey = document.getElementById("journey")!;
    const { start, end } = ANOMALY_X.outro;
    let aboutLeft = 0, journeyRight = 0, width = innerWidth, shown = NaN;
    const apply = (force = false) => {
      const exit = anomalyX.progress(scrollY).exit;
      if (exit === shown && !force) return;
      shown = exit;
      const x = scanX(exit, width);
      about.style.clipPath = exit > 0 ? `inset(-2px -2px -2px ${Math.max(0, x - aboutLeft)}px)` : "";
      journey.style.clipPath = exit < 1 ? `inset(-2px ${Math.max(0, journeyRight - x)}px -2px -2px)` : "";
      line.style.transform = `translate3d(${x}px,0,0)`;
      line.style.opacity = exit > 0 && exit < 1 ? "1" : "0";
    };
    const measure = () => {
      aboutLeft = about.getBoundingClientRect().left;
      journeyRight = journey.getBoundingClientRect().right;
      width = document.documentElement.clientWidth;
      apply(true);
    };
    const trigger = ScrollTrigger.create({
      trigger: journey, start: `top ${start * 100}%`, end: `top ${end * 100}%`,
      onUpdate: () => apply(), onLeave: () => apply(), onLeaveBack: () => apply(),
    });
    ScrollTrigger.addEventListener("refresh", measure);
    measure();
    return () => {
      trigger.kill();
      ScrollTrigger.removeEventListener("refresh", measure);
      about.style.clipPath = journey.style.clipPath = "";
      line.style.opacity = "0";
    };
  }, [reduced]);

  return <>
    <section id="about" ref={section} className={styles.about} tabIndex={-1} aria-labelledby="about-heading"
      data-hud-index="02" data-hud-name={siteCopy.baselineName} data-hud-reveal>
      <div ref={hold} className={styles.aboutHold}>
        <h2 id="about-heading" className="label" data-about-reveal>{siteCopy.baseline}</h2>
        <div id="baseline-field" ref={panel} className={styles.baselineField}>
          <canvas ref={canvas} className={styles.fieldCanvas} aria-hidden="true" />
          <p ref={statement} className={styles.statement} data-about-text><Statement text={content.about.statement} /></p>
          <span className={styles.sr}>{siteCopy.baselineField}</span>
        </div>
        <div className={`label ${styles.facts}`} data-about-reveal><AboutBanner /></div>
      </div>
    </section>
    <div ref={scan} className={styles.scanLine} aria-hidden="true" />
    <Journey />
    <Hud />
  </>;
}

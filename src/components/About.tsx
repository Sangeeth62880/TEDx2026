"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { content, siteCopy } from "@/content/content";
import { ANOMALY_X, anomalyX } from "@/lib/anomalyX";
import { useReducedMotion } from "@/lib/motion";
import { AboutBanner } from "./about/AboutBanner";
import { AnomalyXField } from "./about/AnomalyXField";
import { Journey } from "./Journey";
import { Hud } from "./global/Hud";
import styles from "../../app/foundation.module.css";

/**
 * The statement, word by word: the outer span carries the scrubbed exit and the inner one the arrival, both staggered
 * by rendered line. The name is set bold and its "x" is the copy's single red anomaly.
 */
function Statement({ text }: { text: string }) {
  const words = text.split(/\s+/u);
  const marked = words.findIndex(word => word.startsWith("TEDx"));
  return words.map((word, index) => <span key={index}>
    <span className={styles.lineOut}><span className={styles.lineWord} data-line-word>
      {index === marked ? <b>TED<span className={styles.markX}>x</span>{word.slice(4)}</b> : word}
    </span></span>{index < words.length - 1 ? " " : ""}
  </span>);
}

export function About() {
  const section = useRef<HTMLElement>(null);
  const hold = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const statement = useRef<HTMLParagraphElement>(null);
  const reduced = useReducedMotion();

  // Shared geometry for the canvas and the dust; re-measured on every ScrollTrigger refresh.
  useEffect(() => {
    const journey = document.getElementById("journey")!;
    const node = document.querySelector<HTMLElement>("[data-journey-node]") ?? journey;
    const bar = document.getElementById("ruler-dock") ?? journey;
    anomalyX.elements = {
      section: section.current!, hold: hold.current!, panel: panel.current!,
      hero: document.getElementById("hero")!, journey, node, bar,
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

  // Text: lines arrive on the clearing's clock (CSS, keyed to data-cleared) and leave, top line first, as About
  // hands over to Journey (scrubbed).
  useEffect(() => {
    const root = section.current!, text = statement.current!;
    const { clearing, scroll } = ANOMALY_X;
    root.style.setProperty("--about-text-delay", `${clearing.textDelayMs}ms`);
    root.style.setProperty("--about-line-stagger", `${clearing.lineStaggerMs}ms`);
    if (reduced) {
      root.dataset.reduced = "";
      const seen = new IntersectionObserver(([entry]) => root.toggleAttribute("data-visible", entry.isIntersecting), { threshold: .15 });
      seen.observe(root);
      return () => { seen.disconnect(); delete root.dataset.reduced; root.removeAttribute("data-visible"); };
    }
    const words = [...text.querySelectorAll<HTMLElement>("[data-line-word]")];
    const outs = words.map(word => word.parentElement as HTMLElement);
    let exit: gsap.core.Timeline | undefined;
    let debounce: ReturnType<typeof setTimeout> | undefined;
    const build = () => {
      // Group words into rendered lines (read on resize only).
      const lines = new Map<HTMLElement, number>();
      let line = -1, top = -Infinity;
      outs.forEach((out, index) => {
        if (out.offsetTop > top + 2) { line++; top = out.offsetTop; }
        lines.set(out, line);
        words[index].style.setProperty("--i", String(line));
      });
      const progress = exit?.scrollTrigger?.progress ?? 0;
      exit?.scrollTrigger?.kill();
      exit?.kill();
      exit = gsap.timeline({
        scrollTrigger: { trigger: "#journey", start: `top ${scroll.exitStart * 100}%`, end: `top ${scroll.exitEnd * 100}%`, scrub: true },
      });
      exit.fromTo(outs, { opacity: 1, y: 0 }, {
        opacity: 0, y: -12, duration: .5, ease: "power2.in",
        stagger: (index: number, out: HTMLElement) => lines.get(out)! * scroll.headlineStagger,
      }, 0);
      exit.progress(progress);
    };
    build();
    const resize = new ResizeObserver(() => {
      clearTimeout(debounce);
      debounce = setTimeout(build, ANOMALY_X.resizeDebounceMs);
    });
    resize.observe(text);
    return () => {
      clearTimeout(debounce);
      resize.disconnect();
      exit?.scrollTrigger?.kill();
      exit?.kill();
      gsap.set(outs, { clearProps: "transform,opacity" });
      words.forEach(word => word.style.removeProperty("--i"));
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
    <Journey />
    <Hud />
  </>;
}

"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { content, siteCopy } from "@/content/content";
import { ANOMALY_X, anomalyX } from "@/lib/anomalyX";
import { useReducedMotion } from "@/lib/motion";
import { AnomalyXField } from "./about/AnomalyXField";
import { Journey } from "./Journey";
import { Hud } from "./global/Hud";
import styles from "../../app/foundation.module.css";

/** Words wrapped in masks for the line reveal; the "x" of TEDxCUSAT is the copy's single red anomaly. */
function Statement({ text }: { text: string }) {
  const words = text.split(/\s+/u);
  const marked = words.findIndex(word => word.startsWith("TEDx"));
  return words.map((word, index) => <span key={index}>
    <span className={styles.lineMask}><span className={styles.lineWord} data-line-word>
      {index === marked ? <>TED<span className={styles.markX}>x</span>{word.slice(4)}</> : word}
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
    const field = new AnomalyXField(canvas.current!, panel.current!, reduced);
    return () => {
      ScrollTrigger.removeEventListener("refresh", measure);
      field.destroy();
      anomalyX.elements = undefined;
      anomalyX.measured = undefined;
    };
  }, [reduced]);

  // Text: a scrubbed line reveal while the X assembles, and a lift as About hands over to Journey.
  useEffect(() => {
    const root = section.current!, text = statement.current!;
    const reveal = [...root.querySelectorAll<HTMLElement>("[data-about-reveal]")];
    if (reduced) {
      root.dataset.reduced = "";
      const seen = new IntersectionObserver(([entry]) => root.toggleAttribute("data-visible", entry.isIntersecting), { threshold: .15 });
      seen.observe(root);
      return () => { seen.disconnect(); delete root.dataset.reduced; root.removeAttribute("data-visible"); };
    }
    const words = [...text.querySelectorAll<HTMLElement>("[data-line-word]")];
    const { buildStart, buildEnd, exitStart, exitEnd, headlineStagger } = ANOMALY_X.scroll;
    let intro: gsap.core.Timeline | undefined;
    let debounce: ReturnType<typeof setTimeout> | undefined;
    const build = () => {
      // Group masks into lines from their layout positions (read on resize only).
      const lines = new Map<HTMLElement, number>();
      let line = -1, top = -Infinity;
      for (const word of words) {
        const offset = (word.parentElement as HTMLElement).offsetTop;
        if (offset > top + 2) { line++; top = offset; }
        lines.set(word, line);
      }
      const progress = intro?.scrollTrigger?.progress ?? 0;
      intro?.scrollTrigger?.kill();
      intro?.kill();
      intro = gsap.timeline({
        scrollTrigger: { trigger: root, start: `top ${buildStart * 100}%`, end: `top ${buildEnd * 100}%`, scrub: true },
      });
      intro.fromTo(words, { yPercent: 110 }, {
        yPercent: 0, duration: .6, ease: "power3.out",
        stagger: (index: number, word: HTMLElement) => lines.get(word)! * headlineStagger,
      }, 0);
      intro.fromTo(reveal, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .5, ease: "power3.out" }, 0);
      intro.progress(progress);
    };
    build();
    const resize = new ResizeObserver(() => {
      clearTimeout(debounce);
      debounce = setTimeout(build, ANOMALY_X.resizeDebounceMs);
    });
    resize.observe(text);
    const lift = gsap.fromTo(text, { opacity: 1, y: 0 }, {
      opacity: 0, y: -24, ease: "none",
      scrollTrigger: { trigger: "#journey", start: `top ${exitStart * 100}%`, end: `top ${exitEnd * 100}%`, scrub: true },
    });
    return () => {
      clearTimeout(debounce);
      resize.disconnect();
      intro?.scrollTrigger?.kill();
      intro?.kill();
      lift.scrollTrigger?.kill();
      lift.kill();
      gsap.set([...words, ...reveal, text], { clearProps: "transform,opacity" });
    };
  }, [reduced]);

  return <>
    <section id="about" ref={section} className={styles.about} tabIndex={-1} aria-labelledby="about-heading"
      data-hud-index="02" data-hud-name={siteCopy.baselineName} data-hud-reveal
      style={{ "--about-hold": `${ANOMALY_X.scroll.holdVh}vh` } as CSSProperties}>
      <div ref={hold} className={styles.aboutHold}>
        <h2 id="about-heading" className="label" data-about-reveal>{siteCopy.baseline}</h2>
        <p ref={statement} className={`display ${styles.statement}`} data-about-text><Statement text={content.about.statement} /></p>
        <div id="baseline-field" ref={panel} className={styles.baselineField}>
          <canvas ref={canvas} className={styles.fieldCanvas} aria-hidden="true" />
          <span className={styles.sr}>{siteCopy.baselineField}</span>
        </div>
        <ul className={`label ${styles.facts}`} data-about-reveal>
          {siteCopy.aboutFacts.map(fact => <li key={fact}>{fact}</li>)}
        </ul>
      </div>
    </section>
    <Journey />
    <Hud firstSection={{ index: "01", name: siteCopy.subject }} />
  </>;
}

"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { siteCopy } from "@/content/content";
import { countdownSection as config } from "@/data/countdown";
import { clampUnit } from "@/lib/baseline";
import { digitLayout } from "@/lib/grid/digits";
import { useReducedMotion } from "@/lib/motion";
import { PrimaryButton } from "./global/PrimaryButton";
import { CountdownField } from "./countdown/CountdownField";
import { createNow, readClock, spokenTime, type Phase, type Reading } from "./countdown/clock";
import styles from "./countdown.module.css";

const { copy, labels, intro, outro } = config;
const [date, ...place] = copy.line.split(" · ");
const units = [labels.days, labels.hours, labels.minutes, labels.seconds];
/** 0 to 1 as a distance shrinks from one end of its window to the other. */
const through = (distance: number, from: number, to: number) => clampUnit((from - distance) / (from - to));
const percent = (cells: number, of: number) => `${cells / of * 100}%`;

export function Countdown() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const timer = useRef<HTMLParagraphElement>(null);
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("before");
  const [dayDigits, setDayDigits] = useState(2);

  useEffect(() => {
    const root = section.current!, surface = canvas.current!;
    const now = createNow();
    const reading: Reading = { phase: "before", days: 0, hours: 0, minutes: 0, seconds: 0 };
    const frame = { top: 0, height: 0, viewport: innerHeight };
    let reveal: gsap.core.Timeline | undefined;
    let revealed = -1, spoken = "", visible = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    /** Scroll windows, from cached geometry. */
    const scrub = () => {
      if (reduced) return;
      const top = (frame.top - scrollY) / frame.viewport, bottom = top + frame.height / frame.viewport;
      field.wave = through(top, intro.wave.from, intro.wave.to);
      field.leave = through(bottom, outro.from, outro.to);
      const text = through(top, intro.text.from, intro.text.to);
      if (text !== revealed) reveal?.progress(revealed = text);
    };
    const field = new CountdownField(surface, reduced, scrub);

    const context = gsap.context(() => {
      if (reduced) return;
      const { shiftPx, duration, stagger } = intro.text;
      const targets = [...root.querySelectorAll("[data-unit]"), root.querySelector("h2"), ...root.querySelectorAll("[data-line], [data-action]")];
      reveal = gsap.timeline({ paused: true })
        .fromTo("[data-hair]", { opacity: 0 }, { opacity: 1, duration, ease: "none" }, 0)
        .fromTo(targets, { opacity: 0, y: shiftPx }, { opacity: 1, y: 0, duration, stagger, ease: "power2.out" }, 0);
    }, root);

    const sync = (animate: boolean) => {
      readClock(now(), reading);
      field.show(reading, animate);
      setPhase(reading.phase);
      setDayDigits(Math.max(2, String(reading.days).length));
      const text = reading.phase === "before" ? spokenTime(reading) : copy[reading.phase];
      if (text !== spoken) timer.current!.textContent = spoken = text;
      if (reduced && visible) field.draw();
    };
    // Every tick reads the clock again and aims for the next whole second, so late timers never add up.
    const tick = () => {
      sync(true);
      timeout = setTimeout(tick, 1000 - now() % 1000);
    };
    const returned = () => {
      if (document.hidden) return;
      clearTimeout(timeout);
      sync(false);
      field.settle();
      timeout = setTimeout(tick, 1000 - now() % 1000);
    };
    tick();

    const measure = () => {
      const box = root.getBoundingClientRect();
      frame.top = box.top + scrollY;
      frame.height = box.height;
      frame.viewport = innerHeight;
      field.measure();
      field.draw();
    };
    const resize = new ResizeObserver(([entry]) => { field.resize(entry.contentRect.width, reading); measure(); });
    resize.observe(surface);
    const near = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      root.toggleAttribute("data-visible", visible);
      field.run(visible);
      if (visible) field.draw();
    }, { rootMargin: reduced ? "0px 0px -15%" : "10% 0px" });
    near.observe(root);
    ScrollTrigger.addEventListener("refresh", measure);
    document.addEventListener("visibilitychange", returned);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", returned);
      ScrollTrigger.removeEventListener("refresh", measure);
      near.disconnect();
      resize.disconnect();
      field.destroy();
      context.revert();
    };
  }, [reduced]);

  const wide = digitLayout(dayDigits, false), stacked = digitLayout(dayDigits, true);
  return <section id="countdown" ref={section} tabIndex={-1} className={styles.section} aria-labelledby="countdown-heading"
    data-phase={phase} data-reduced={reduced || undefined}
    style={{ "--wide": wide.cols / wide.rows, "--stacked": stacked.cols / stacked.rows } as CSSProperties}>
    <i className={styles.hair} data-hair aria-hidden="true" />
    <h2 id="countdown-heading" className="label">{phase === "before" ? copy.eyebrow : copy[phase]}</h2>
    <div className={styles.field}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className={`label ${styles.units}`} aria-hidden="true">
        {units.map((unit, i) => <span key={unit} style={{
          "--x": percent(wide.groups[i].center, wide.cols),
          "--stacked-x": percent(stacked.groups[i].center, stacked.cols),
          "--stacked-y": percent(stacked.groups[i].below + config.grid.stacked.rowGap / 2, stacked.rows),
        } as CSSProperties}><span data-unit>{unit}</span></span>)}
      </div>
    </div>
    <p ref={timer} role="timer" aria-live="off" className={styles.sr} />
    <div className={styles.foot}>
      <i className={styles.hair} data-hair aria-hidden="true" />
      <p className={`label ${styles.line}`} data-line>{date}{place.length > 0 && <span> · {place.join(" · ")}</span>}</p>
      {phase !== "after" && <div data-action><PrimaryButton href="/tickets" clientRoute>{siteCopy.navigation.tickets}</PrimaryButton></div>}
    </div>
  </section>;
}

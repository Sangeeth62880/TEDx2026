"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { siteCopy } from "@/content/content";
import { countdownSection as config } from "@/data/countdown";
import { clampUnit } from "@/lib/baseline";
import { digitLayout } from "@/lib/grid/digits";
import { useReducedMotion } from "@/lib/motion";
import { eventDate, eventEnd } from "@/lib/site";
import { PrimaryButton } from "./global/PrimaryButton";
import { CountdownField, leaving } from "./countdown/CountdownField";
import { createNow, readClock, spokenTime, type Phase, type Reading, type Span } from "./countdown/clock";
import { useSite } from "./SiteProvider";
import styles from "./countdown.module.css";

const { copy, labels, intro, outro } = config;
const units = [labels.days, labels.hours, labels.minutes, labels.seconds];
/** 0 to 1 as a distance shrinks from one end of its window to the other. */
const through = (distance: number, from: number, to: number) => clampUnit((from - distance) / (from - to));
/** A part's lower edge inside the section. Offsets leave out the entrance's shift. */
const lowerEdge = (part: HTMLElement, root: HTMLElement) => {
  let edge = part.offsetHeight;
  for (let box: HTMLElement | null = part; box && box !== root; box = box.offsetParent as HTMLElement | null) edge += box.offsetTop;
  return edge;
};
const percent = (cells: number, of: number) => `${cells / of * 100}%`;

/** Counts to the start that staff set. Without one there is nothing to count to, so the section stays away. */
export function Countdown() {
  const { event } = useSite();
  const shown = event.start !== null, first = useRef(shown);
  useEffect(() => {
    // It came or went after the page was measured, which moves every section below it.
    if (first.current !== shown) ScrollTrigger.refresh();
    first.current = shown;
  }, [shown]);
  if (!shown) return null;
  const start = Date.parse(event.start!), end = eventEnd(event);
  return <CountdownTo key={`${start}-${end}`} start={start} end={end} date={eventDate(event)} />;
}

function CountdownTo({ start, end, date }: Span & { date: string }) {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const timer = useRef<HTMLParagraphElement>(null);
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("before");
  const [dayDigits, setDayDigits] = useState(2);

  useEffect(() => {
    const root = section.current!, surface = canvas.current!;
    const now = createNow(), span = { start, end };
    const reading: Reading = { phase: "before", days: 0, hours: 0, minutes: 0, seconds: 0 };
    const frame = { top: 0, viewport: innerHeight };
    /** Every text and hairline, with its entrance and then its outro on one timeline. */
    const parts: { node: HTMLElement; edge: number; leave: number; time: number; timeline: gsap.core.Timeline }[] = [];
    let shownPhase: Phase | undefined, shownDigits = 0;
    let entranceTime = 0, spoken = "", visible = false, blank: boolean | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    /** Scroll windows, from cached geometry. */
    const scrub = () => {
      if (reduced) return;
      const top = frame.top - scrollY, band = outro.band * frame.viewport;
      field.top = top;
      field.band = band;
      field.wave = through(top / frame.viewport, intro.wave.from, intro.wave.to);
      const text = through(top / frame.viewport, intro.text.from, intro.text.to);
      for (const part of parts) {
        const time = text * entranceTime + leaving(part.edge, top, band) * part.leave;
        if (time !== part.time) part.timeline.time(part.time = time);
      }
      if (blank !== (text === 0)) root.toggleAttribute("data-blank", blank = text === 0);
    };
    const field = new CountdownField(surface, reduced, scrub);

    const context = gsap.context(() => {
      if (reduced) return;
      const { shiftPx, duration, stagger } = intro.text;
      const units = [...root.querySelectorAll<HTMLElement>("[data-unit]")];
      const foot = [...root.querySelectorAll<HTMLElement>("[data-line], [data-action]")];
      const texts = [...units, root.querySelector<HTMLElement>("h2")!, ...foot];
      entranceTime = duration + (texts.length - 1) * stagger;
      const add = (node: HTMLElement, leave: number, build: (timeline: gsap.core.Timeline) => void) => {
        const timeline = gsap.timeline({ paused: true });
        build(timeline);
        parts.push({ node, edge: 0, leave, time: -1, timeline });
      };
      for (const node of root.querySelectorAll<HTMLElement>("[data-hair]")) add(node, duration, timeline => timeline
        .fromTo(node, { opacity: 0 }, { opacity: 1, duration, ease: "none" }, 0)
        .to(node, { opacity: 0, duration, ease: "none" }, entranceTime));
      texts.forEach((node, i) => {
        // The units leave from the right, as their digits unwind, and the ticket button goes after the date.
        const unit = units.indexOf(node), last = foot.indexOf(node);
        const wait = (unit < 0 ? Math.max(0, last) : units.length - 1 - unit) * stagger;
        const group = unit < 0 ? last < 0 ? 1 : foot.length : units.length;
        add(node, duration + (group - 1) * stagger, timeline => timeline
          .fromTo(node, { opacity: 0, y: shiftPx }, { opacity: 1, y: 0, duration, ease: "power2.out" }, i * stagger)
          .to(node, { opacity: 0, y: -shiftPx, duration, ease: "power2.in" }, entranceTime + wait));
      });
    }, root);

    const sync = (animate: boolean) => {
      readClock(now(), span, reading);
      field.show(reading, animate);
      if (reading.phase !== shownPhase) setPhase(shownPhase = reading.phase);
      const digits = Math.max(2, String(reading.days).length);
      if (digits !== shownDigits) setDayDigits(shownDigits = digits);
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
      frame.viewport = innerHeight;
      for (const part of parts) part.edge = lowerEdge(part.node, root);
      field.measure();
      field.draw();
    };
    const resize = new ResizeObserver(([entry]) => { field.resize(entry.contentRect.width, reading); measure(); });
    resize.observe(surface.parentElement!);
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
  }, [reduced, start, end]);

  const wide = digitLayout(dayDigits, false), stacked = digitLayout(dayDigits, true);
  return <section id="countdown" ref={section} tabIndex={-1} className={styles.section} aria-labelledby="countdown-heading"
    data-phase={phase} data-reduced={reduced || undefined}
    style={{ "--wide": wide.cols / wide.rows, "--stacked": stacked.cols / stacked.rows } as CSSProperties}>
    <div className={styles.view}>
      <i className={styles.hair} data-hair aria-hidden="true" />
      <h2 id="countdown-heading" className="label">{`${config.index} - ${phase === "before" ? copy.eyebrow : copy[phase]}`}</h2>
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
        <p className={`label ${styles.line}`} data-line>{date}<span> · {copy.place}</span></p>
        {phase !== "after" && <div data-action><PrimaryButton href="/tickets" clientRoute>{siteCopy.navigation.tickets}</PrimaryButton></div>}
      </div>
    </div>
  </section>;
}

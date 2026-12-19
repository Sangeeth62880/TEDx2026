"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { countdownSection } from "@/data/countdown";
import { pastEditions, pastSpeakersSection as config } from "@/data/pastSpeakers";
import { prefersReducedMotion, useReducedMotion } from "@/lib/motion";
import { siteCopy, tba, type Speaker } from "@/content/content";
import { DustImage } from "./DustImage";
import styles from "./past-speakers.module.css";

const { perView, entrance, switchEdition, drag, copy } = config;
const variables = {
  "--full-desktop": perView.desktop.full, "--peek-desktop": perView.desktop.peek,
  "--full-tablet": perView.tablet.full, "--peek-tablet": perView.tablet.peek,
  "--card-mobile": `${perView.mobile.cardWidth * 100}%`, "--bio-lines": config.bioLines, "--hover-ms": `${config.hoverMs}ms`,
  "--out-ms": `${switchEdition.outMs}ms`, "--in-ms": `${switchEdition.inMs}ms`, "--in-step": `${switchEdition.staggerMs}ms`,
  "--head-ms": `${entrance.headMs}ms`, "--photo-ms": `${entrance.photoMs}ms`, "--photo-from": entrance.scaleFrom,
  "--step-ms": `${entrance.staggerMs}ms`, "--text-ms": `${entrance.textMs}ms`, "--text-shift": `${entrance.textShiftPx}px`,
} as CSSProperties;
/** Cards past the peeking one are out of view, so they share its delay. */
const lastDelay = perView.desktop.full;

type Transport = { go: (direction: 1 | -1) => void; lead: (card: number) => void };

function Card({ speaker, index, zoom }: { speaker: Speaker; index: number; zoom?: number }) {
  const id = `past-speaker-${index}`;
  return <li className={styles.item} style={{ "--order": Math.min(index, lastDelay) } as CSSProperties}>
    <article className={styles.card} tabIndex={0} aria-labelledby={id} data-archive-card>
      <div className={styles.frame}>
        <span className={styles.plus} aria-hidden="true" />
        <div className={styles.reveal} style={{ "--zoom": zoom, "--focus": config.framing.focus[speaker.name] } as CSSProperties}>
          <DustImage photo={speaker.photo} className={styles.photo} transition="static"
            imageProps={{ alt: "", sizes: "(max-width: 47.99rem) 80vw, (max-width: 63.99rem) 45vw, 28vw" }} />
        </div>
        <span className={styles.cross} aria-hidden="true" />
      </div>
      <div className={styles.copy}>
        <h3 id={id}>{tba(speaker.name)}</h3>
        <p className={`label ${styles.role}`}>{tba(speaker.role)}</p>
        <p className={styles.bio} data-archive-bio>{tba(speaker.bio)}</p>
      </div>
    </article>
  </li>;
}

export function PastSpeakers() {
  const section = useRef<HTMLElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const ruler = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const transport = useRef<Transport>(null);
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const [{ shown, fresh }, setShown] = useState({ shown: 0, fresh: false });
  const [edge, setEdge] = useState({ start: true, end: false });
  const edition = pastEditions[shown], selected = pastEditions[active];

  // The countdown's grid lands on this section's top rule, which draws in with the scroll.
  useEffect(() => {
    if (reduced) return;
    gsap.registerPlugin(ScrollTrigger);
    const root = section.current!, { from, to } = countdownSection.arrival.rule;
    const context = gsap.context(() => {
      gsap.fromTo(root, { "--rule": 0 }, { "--rule": 1, ease: "none", scrollTrigger: {
        // Refreshed after Journey's pin, which moves everything below it.
        trigger: root, start: `top ${from * 100}%`, end: `top ${to * 100}%`, scrub: true, refreshPriority: -1,
      } });
    });
    return () => context.revert();
  }, [reduced]);

  // The entrance plays once: CSS does the work when each part is marked as seen.
  useEffect(() => {
    const root = section.current!;
    const watch = (element: Element, line: number, mark: string) => {
      const observer = new IntersectionObserver(([entry]) => {
        // A jump past the section counts as seen.
        if (!entry.isIntersecting && entry.boundingClientRect.top > 0) return;
        root.setAttribute(mark, "");
        observer.disconnect();
      }, { rootMargin: `0px 0px ${(line - 1) * 100}%` });
      observer.observe(element);
      return observer;
    };
    const observers = [watch(root.querySelector("header")!, entrance.headAt, "data-head-seen"),
      watch(scroller.current!, entrance.rowAt, "data-row-seen")];
    return () => observers.forEach(observer => observer.disconnect());
  }, []);

  // Choosing an edition fades the row out, then swaps it.
  useEffect(() => {
    if (active === shown) return;
    const timer = setTimeout(() => setShown({ shown: active, fresh: true }), prefersReducedMotion() ? 0 : switchEdition.outMs);
    return () => clearTimeout(timer);
  }, [active, shown]);

  // Native scrolling with snap. This adds the buttons, keys, mouse drag and ruler on top of it.
  useEffect(() => {
    const view = scroller.current!, track = view.firstElementChild!, rule = ruler.current!, mark = bar.current!;
    const listening = new AbortController(), { signal } = listening;
    let step = 1, max = 0, width = 1, stops = [0];
    let target: number | undefined, settling: ReturnType<typeof setTimeout> | undefined;
    let press: { x: number; left: number; moving: boolean; at: number; lastX: number; speed: number } | undefined;
    let dragged = false, atStart: boolean | undefined, atEnd: boolean | undefined;

    const nearest = (x: number) => stops.reduce((best, stop, i) => Math.abs(stop - x) < Math.abs(stops[best] - x) ? i : best, 0);
    const paint = () => {
      const x = Math.min(max, Math.max(0, view.scrollLeft));
      mark.style.transform = `translateX(${x / width * 100}%) scaleX(${(width - max) / width})`;
      const start = x <= 1, end = x >= max - 1;
      // React only hears about it when an end is reached or left.
      if (start !== atStart || end !== atEnd) setEdge({ start: atStart = start, end: atEnd = end });
    };
    const settle = () => {
      target = undefined;
      if (!press?.moving) view.removeAttribute("data-dragging");
    };
    // Slow frames can leave long gaps between scroll events, so the timer only stands in where `scrollend` is missing.
    const timed = !("onscrollend" in window);
    const settleLater = () => { clearTimeout(settling); settling = setTimeout(settle, config.settleMs); };
    const move = (index: number) => {
      target = Math.min(stops.length - 1, Math.max(0, index));
      const distance = stops[target] - view.scrollLeft;
      // No distance, no scroll events.
      if (Math.abs(distance) < 1) settle();
      else view.scrollBy({ left: distance, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    };
    const measure = () => {
      const [first, second] = track.children as unknown as HTMLElement[];
      width = view.scrollWidth;
      max = Math.max(0, width - view.clientWidth);
      step = second ? second.offsetLeft - first.offsetLeft : width;
      stops = [];
      for (let x = 0; x < max - 1; x += step) stops.push(x);
      stops.push(max);
      rule.style.setProperty("--step", `${step / width * 100}%`);
      paint();
    };
    transport.current = { go: direction => move((target ?? nearest(view.scrollLeft)) + direction), lead: move };

    view.addEventListener("scroll", () => { paint(); if (timed) settleLater(); }, { passive: true, signal });
    // Lenis stops `scrollend` at the window, so it has to be caught there.
    window.addEventListener("scrollend", event => { if (event.target === view) settle(); }, { capture: true, signal });
    // A new gesture takes over from a move in progress.
    view.addEventListener("wheel", event => { if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) target = undefined; }, { passive: true, signal });
    view.addEventListener("dragstart", event => event.preventDefault(), { signal });
    view.addEventListener("pointerdown", event => {
      dragged = false;
      target = undefined;
      if (event.pointerType !== "mouse" || event.button !== 0 || !max) return;
      press = { x: event.clientX, left: view.scrollLeft, moving: false, at: event.timeStamp, lastX: event.clientX, speed: 0 };
    }, { signal });
    view.addEventListener("pointermove", event => {
      if (!press || event.pointerType !== "mouse") return;
      const travel = event.clientX - press.x;
      if (!press.moving) {
        if (Math.abs(travel) < drag.thresholdPx) return;
        press.moving = dragged = true;
        press.x += Math.sign(travel) * drag.thresholdPx;
        press.left = view.scrollLeft;
        view.setPointerCapture(event.pointerId);
        view.setAttribute("data-dragging", "");
      }
      const elapsed = event.timeStamp - press.at;
      if (elapsed > 0) {
        press.speed += ((press.lastX - event.clientX) / elapsed - press.speed) * Math.min(1, elapsed / 40);
        press.at = event.timeStamp;
        press.lastX = event.clientX;
      }
      view.scrollLeft = press.left - (event.clientX - press.x);
    }, { signal });
    const release = (event: PointerEvent) => {
      const ended = press;
      press = undefined;
      if (!ended?.moving) return;
      const speed = event.timeStamp - ended.at > 80 ? 0 : ended.speed;
      // Snap stays off until the smooth scroll arrives, or it would jump there.
      move(nearest(view.scrollLeft + speed * drag.momentumMs));
    };
    // A press can leave the row before it becomes a drag.
    for (const name of ["pointerup", "pointercancel"] as const) window.addEventListener(name, release, { signal });
    view.addEventListener("click", event => {
      if (!dragged) return;
      dragged = false;
      event.preventDefault();
      event.stopPropagation();
    }, { capture: true, signal });

    view.scrollTo({ left: 0, behavior: "instant" });
    const resize = new ResizeObserver(measure);
    resize.observe(view);
    measure();
    return () => {
      listening.abort();
      resize.disconnect();
      clearTimeout(settling);
      view.removeAttribute("data-dragging");
      transport.current = null;
    };
  }, [shown]);

  function keys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const direction = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!direction) return;
    event.preventDefault();
    const cards = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-archive-card]")];
    const from = cards.findIndex(card => card.contains(document.activeElement));
    if (from < 0) { transport.current?.go(direction); return; }
    const to = Math.min(cards.length - 1, Math.max(0, from + direction));
    cards[to].focus({ preventScroll: true });
    transport.current?.lead(to);
  }

  return <section id="past-speakers" ref={section} tabIndex={-1} className={styles.section} aria-labelledby="past-speakers-heading"
    data-hud-index="05" data-hud-name={siteCopy.pastSpeakers} style={variables}>
    <div data-footer-recede>
      <header className={styles.head}>
        <h2 id="past-speakers-heading" className={`display ${styles.title}`}><span>{siteCopy.pastSpeakers}</span></h2>
        <div className={`label ${styles.edition}`}>
          {pastEditions.length > 1
            ? <div className={styles.switcher} role="group" aria-label={copy.editions}>
              {pastEditions.map(({ id, name }, i) => <button key={id} type="button" aria-pressed={i === active} data-cursor="link" onClick={() => setActive(i)}>{name}</button>)}
            </div>
            : <strong>{selected.name}</strong>}
          <span>{selected.date}</span>
        </div>
      </header>
      {/* Lenis keeps the vertical wheel; mostly horizontal gestures stay native. */}
      <div ref={scroller} className={styles.scroller} role="region" aria-label={siteCopy.pastSpeakers} tabIndex={0} onKeyDown={keys}
        data-lenis-prevent-horizontal data-leaving={active !== shown || undefined} data-archive-scroller>
        <ul key={edition.id} className={styles.track} role="list" data-fresh={fresh || undefined}>
          {edition.speakers.map((speaker, i) => <Card key={speaker.name} speaker={speaker} index={i} zoom={config.framing.zoom[edition.id]} />)}
        </ul>
      </div>
      <div className={styles.controls}>
        <div ref={ruler} className={styles.ruler} aria-hidden="true" data-archive-ruler>
          {edition.speakers.map((speaker, i) => <i key={speaker.name} style={{ "--i": i } as CSSProperties} />)}
          <span ref={bar} />
        </div>
        <div className={`label ${styles.buttons}`}>
          <button type="button" aria-disabled={edge.start} data-cursor={edge.start ? undefined : "link"} onClick={() => { if (!edge.start) transport.current?.go(-1); }}><span aria-hidden="true">← </span>{copy.previous}</button>
          <button type="button" aria-disabled={edge.end} data-cursor={edge.end ? undefined : "link"} onClick={() => { if (!edge.end) transport.current?.go(1); }}>{copy.next}<span aria-hidden="true"> →</span></button>
        </div>
      </div>
    </div>
  </section>;
}

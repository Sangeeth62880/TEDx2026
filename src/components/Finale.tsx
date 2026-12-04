"use client";

import { nextFrame } from "@/lib/scroll";

import { ScrollTrigger } from "gsap/ScrollTrigger";
import { documentBox } from "@/lib/documentBox";
import { useEffect, useRef, type MouseEvent } from "react";
import { artwork, content, siteCopy, TODO, tba, type EventStatus } from "@/content/content";
import { prefersReducedMotion, useReducedMotion } from "@/lib/motion";
import { finaleProgress } from "@/lib/finale";
import { PrimaryButton } from "./global/PrimaryButton";
import { SiteFooter } from "./SiteFooter";
import styles from "./finale.module.css";

const available = (value?: string): value is string => Boolean(value && !value.startsWith(TODO));
export function Finale({ statusPreview }: { statusPreview?: EventStatus }) {
  const { event } = content;
  const tickets = useRef<HTMLElement>(null);
  const departure = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const reduced = useReducedMotion();
  const status = statusPreview ?? (event.status === "soldout" || (event.status === "open" && available(event.ticketUrl)) ? event.status : "soon");
  const ticketHref = available(event.ticketUrl) ? event.ticketUrl : "#tickets";

  useEffect(() => {
    if (reduced || prefersReducedMotion()) return;
    const ticket = tickets.current!, end = document.getElementById("footer")!;
    const ground = document.createElement("div");
    ground.className = styles.climax;
    ground.setAttribute("aria-hidden", "true");
    document.body.prepend(ground);
    const ticketBox = documentBox(ticket), footerBox = documentBox(end);
    const measure = () => { ticketBox.measure(); footerBox.measure(); schedule(); };
    ScrollTrigger.addEventListener("refresh", measure);
    let frame: (() => void) | undefined;
    function paint() {
      frame = undefined;
      const { gather, restore } = finaleProgress(ticketBox.read(), footerBox.read(), innerHeight);
      const amount = gather * (1 - restore);
      const climax = amount.toFixed(3);
      if (ground.style.getPropertyValue("--climax") !== climax) ground.style.setProperty("--climax", climax);
      const progress = gather.toFixed(3);
      if (ticket.dataset.gather !== progress) {
        ticket.dataset.gather = progress;
        if (gather > 0) window.dispatchEvent(new Event("dust:wake"));
      }
      const restored = restore.toFixed(3);
      if (end.dataset.restore !== restored) end.dataset.restore = restored;
    }
    function schedule() { if (!frame && !document.hidden) frame = nextFrame(paint); }
    function visibility() {
      if (document.hidden) { frame?.(); frame = undefined; }
      else schedule();
    }
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", measure);
    schedule();
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", measure);
      ScrollTrigger.removeEventListener("refresh", measure);
      frame?.();
      ground.remove();
    };
  }, [reduced]);

  useEffect(() => () => clearTimeout(departure.current), []);

  function reserve(event: MouseEvent<HTMLElement>) {
    if (statusPreview && !available(content.event.ticketUrl)) { event.preventDefault(); return; }
    if (prefersReducedMotion() || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    if (departure.current === undefined) departure.current = setTimeout(() => location.assign(ticketHref), 120);
  }

  return <>
    <section id="tickets" ref={tickets} tabIndex={-1} className={styles.tickets} aria-labelledby="tickets-heading"
      data-hud-index="06" data-hud-name={siteCopy.resolve} data-ticket-status={status}>
      <img className={styles.stillFigure} src={artwork.hero.portrait} width={artwork.subject.width} height={artwork.subject.height} loading="lazy" decoding="async" alt="" aria-hidden="true" />
      <div className={styles.booking}>
        <h2 className={styles.sr} id="tickets-heading">{siteCopy.navigation.tickets}</h2>
        <dl className={`label ${styles.metadata}`}>
          {[[siteCopy.date, event.date], [siteCopy.venue, event.venue], [siteCopy.time, event.time || TODO]].map(([name, value]) =>
            <div key={name}><dt>{name}</dt><dd data-tba={tba(value) === "TBA" || undefined}>{tba(value)}</dd></div>)}
        </dl>
        {status === "open" ? <div id="ticket-border"><PrimaryButton wide href={ticketHref} onClick={reserve}>{siteCopy.reserve}</PrimaryButton></div> :
          status === "soldout" ? <div id="ticket-border"><PrimaryButton wide disabled>{siteCopy.soldOut}</PrimaryButton></div> :
            <div className={styles.pending} id="ticket-border">
              <p>{siteCopy.bookingSoon}</p><span className="label" data-tba>{tba(event.status)}</span>
            </div>}
      </div>
    </section>
    <SiteFooter home />
  </>;
}

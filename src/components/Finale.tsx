"use client";

import { nextFrame } from "@/lib/scroll";

import { ScrollTrigger } from "gsap/ScrollTrigger";
import { documentBox } from "@/lib/documentBox";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { artwork, content, siteCopy, TODO, tba, type EventStatus } from "@/content/content";
import type { TicketPublicSnapshot } from "@/lib/ticketsBackend";
import { prefersReducedMotion, useReducedMotion } from "@/lib/motion";
import { finaleProgress, hasTicketUrl, resolveTicketStatus } from "@/lib/finale";
import { PrimaryButton } from "./global/PrimaryButton";
import { eventInterlude } from "@/lib/eventInterlude";
import { VenueInterlude } from "./VenueInterlude";
import { DustImage } from "./DustImage";
import { SiteFooter } from "./SiteFooter";
import styles from "./finale.module.css";

function splitBackendDateTime(dateTime: string | null | undefined): { date: string | null; time: string | null } {
  if (!dateTime) return { date: null, time: null };
  const trimmed = dateTime.trim();
  if (!trimmed) return { date: null, time: null };
  const comma = trimmed.indexOf(",");
  if (comma === -1) return { date: trimmed, time: null };
  const date = trimmed.slice(0, comma).trim();
  const time = trimmed.slice(comma + 1).trim();
  return { date: date || null, time: time || null };
}

export function Finale({ statusPreview }: { statusPreview?: EventStatus }) {
  const { event } = content;
  const schedule = eventInterlude(event);
  const tickets = useRef<HTMLElement>(null);
  const departure = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const reduced = useReducedMotion();
  const status = resolveTicketStatus(event, statusPreview);
  const ticketHref = "/tickets";
  const [backendEvent, setBackendEvent] = useState<{ date: string | null; venue: string | null; time: string | null } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/tickets", { cache: "no-store", signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; snapshot?: TicketPublicSnapshot } | null) => {
        if (!data?.ok || !data.snapshot) return;
        const { date, time } = splitBackendDateTime(data.snapshot.dateTime);
        const venue = data.snapshot.venue?.trim() || null;
        setBackendEvent({ date, venue, time });
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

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
    if (statusPreview && !hasTicketUrl(content.event.ticketUrl) && ticketHref !== "/tickets") { event.preventDefault(); return; }
    if (ticketHref === "/tickets" || prefersReducedMotion() || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    if (departure.current === undefined) departure.current = setTimeout(() => location.assign(ticketHref), 120);
  }

  return <>
    {schedule && <VenueInterlude schedule={schedule} />}
    <section id="tickets" ref={tickets} tabIndex={-1} className={styles.tickets} aria-labelledby="tickets-heading"
      data-hud-index={schedule ? "07" : "06"} data-hud-name={siteCopy.resolve} data-ticket-status={status}>
      <DustImage className={styles.stillFigure} fallback={artwork.hero.portrait} dimensions={artwork.subject} fit="contain" />
      <div className={styles.booking}>
        <h2 className={styles.sr} id="tickets-heading">{siteCopy.navigation.tickets}</h2>
        <dl className={`label ${styles.metadata}`}>
          {[
            [siteCopy.date, backendEvent?.date ?? event.date],
            [siteCopy.venue, backendEvent?.venue ?? event.venue],
            [siteCopy.time, backendEvent?.time ?? (event.time || TODO)],
          ].map(([name, value]) =>
            <div key={name}><dt>{name}</dt><dd data-tba={tba(value) === "TBA" || undefined}>{tba(value)}</dd></div>)}
        </dl>
        {status === "open" ? <div id="ticket-border"><PrimaryButton wide clientRoute href={ticketHref} onClick={reserve}>{siteCopy.reserve}</PrimaryButton></div> :
          status === "soldout" ? <div id="ticket-border"><PrimaryButton wide disabled>{siteCopy.soldOut}</PrimaryButton></div> :
            <div className={styles.pending} id="ticket-border">
              <p>{siteCopy.bookingSoon}</p>
              <div className={styles.pendingActions}>
                <PrimaryButton clientRoute href={ticketHref}>{siteCopy.openTickets}</PrimaryButton>
              </div>
            </div>}
      </div>
    </section>
    <SiteFooter home status={status} index={schedule ? "08" : "07"} />
  </>;
}

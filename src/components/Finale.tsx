"use client";

import { nextFrame } from "@/lib/scroll";

import { ScrollTrigger } from "gsap/ScrollTrigger";
import { documentBox } from "@/lib/documentBox";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { artwork, content, siteCopy, TODO, tba, type EventStatus, type MerchItem } from "@/content/content";
import { claimAnomaly, motionPriority, prefersReducedMotion, useReducedMotion } from "@/lib/motion";
import { finaleProgress } from "@/lib/finale";
import { navigationEase, scrollToSection } from "@/lib/scroll";
import { TextLink } from "./global/Links";
import { PrimaryButton } from "./global/PrimaryButton";
import { DustImage } from "./DustImage";
import { LatticeMark } from "./LatticeMark";
import styles from "./finale.module.css";

const available = (value?: string): value is string => Boolean(value && !value.startsWith(TODO));
const merchandise = content.merch;

function Specimen({ item, index, count }: { item: MerchItem; index: number; count: number }) {
  const [alternateVisible, setAlternateVisible] = useState(false);
  const [photo, alternate] = item.images;
  const sizes = "(max-width: 47.99rem) 100vw, 50vw";
  return <figure>
    <a href={item.url} aria-label={`${item.name} · ${siteCopy.viewDetails}`} data-cursor="media" data-cursor-label={siteCopy.view}
      className={styles.specimenLink}
      onPointerEnter={event => { if (event.pointerType !== "touch") setAlternateVisible(true); }}
      onPointerLeave={() => setAlternateVisible(false)} onFocus={() => setAlternateVisible(true)} onBlur={() => setAlternateVisible(false)}>
      <div className={styles.media}>
        <DustImage photo={photo} fit="contain" className={styles.productImage} imageProps={{ sizes }} />
        {alternate && <DustImage photo={alternate} fit="contain" className={styles.productImage}
          transition="interaction" active={alternateVisible} imageProps={{ sizes, alt: "" }} />}
      </div>
    </a>
    <figcaption className={styles.caption}>
      <span>{item.name}</span><span>{item.price}</span>
      <span>{String(index + 1).padStart(2, "0")}/{String(count).padStart(2, "0")}</span>
      <p>{item.sizes.join(" · ")}</p>
    </figcaption>
  </figure>;
}

function KochiTime() {
  const clock = useRef<HTMLTimeElement>(null);
  useEffect(() => {
    const format = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    });
    const tick = () => {
      const now = new Date();
      clock.current!.dateTime = now.toISOString();
      clock.current!.textContent = format.format(now);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  return <span>{siteCopy.kochi} <time ref={clock}>—</time></span>;
}

export function Finale({ statusPreview }: { statusPreview?: EventStatus }) {
  const { event, contact, footer: archiveFooter } = content;
  const tickets = useRef<HTMLElement>(null);
  const footer = useRef<HTMLElement>(null);
  const store = useRef<HTMLElement>(null);
  const scanline = useRef<HTMLDivElement>(null);
  const departure = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const reduced = useReducedMotion();
  const status = statusPreview ?? (event.status === "soldout" || (event.status === "open" && available(event.ticketUrl)) ? event.status : "soon");
  const ticketHref = available(event.ticketUrl) ? event.ticketUrl : "#tickets";

  useEffect(() => {
    if (reduced || prefersReducedMotion()) return;
    const ticket = tickets.current!, end = footer.current!, panel = store.current!, line = scanline.current!;
    const ground = document.createElement("div");
    ground.className = styles.climax;
    ground.setAttribute("aria-hidden", "true");
    document.body.prepend(ground);
    const storeBox = documentBox(panel), ticketBox = documentBox(ticket), footerBox = documentBox(end);
    const measure = () => { storeBox.measure(); ticketBox.measure(); footerBox.measure(); schedule(); };
    ScrollTrigger.addEventListener("refresh", measure);
    let scanStart: number | undefined;
    let frame: (() => void) | undefined;
    let finished = false;
    let pausedGather = false;
    let gatherResume: number | undefined;
    let release: (() => void) | undefined;
    function settleScan() {
      line.hidden = true;
      panel.style.removeProperty("clip-path");
      panel.removeAttribute("data-scanning");
      release?.();
      release = undefined;
      finished = true;
    }
    function paint(now: number) {
      frame = undefined;
      const box = storeBox.read();
      if (box.top >= innerHeight) {
        finished = false;
        scanStart = undefined;
        panel.style.removeProperty("clip-path");
        panel.removeAttribute("data-scanning");
        line.hidden = true;
        release?.();
        release = undefined;
      } else if (!finished && box.top > innerHeight * .78 && scanStart === undefined) {
        panel.style.clipPath = "inset(0 0 100%)";
      } else if (!finished && box.bottom > 0) {
        if (scanStart === undefined) {
          scanStart = now;
          release = claimAnomaly(motionPriority.reveal, settleScan);
          if (!release || box.top < 0) settleScan();
        }
        if (!finished) {
          const elapsed = now - scanStart;
          const y = Math.min(1, elapsed / 900) * innerHeight;
          panel.dataset.scanning = "";
          line.hidden = false;
          line.style.transform = `translateY(${Math.round(y)}px)`;
          line.toggleAttribute("data-grain", elapsed < 120);
          panel.style.clipPath = `inset(0 0 ${Math.max(0, box.bottom - Math.max(box.top, y))}px)`;
          if (elapsed >= 900) settleScan(); else schedule();
        }
      } else if (!finished && scanStart !== undefined) settleScan();

      const finale = finaleProgress(ticketBox.read(), footerBox.read(), innerHeight);
      let gather = finale.gather;
      const { restore } = finale;
      if (gather === 0) {
        pausedGather = false;
        gatherResume = undefined;
      } else if (!line.hidden) {
        pausedGather = true;
        gather = 0;
      } else if (pausedGather) {
        gatherResume ??= now;
        const release = Math.min(1, (now - gatherResume) / 280);
        gather *= release * release * (3 - 2 * release);
        if (release === 1) { pausedGather = false; gatherResume = undefined; }
        else schedule();
      }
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
      settleScan();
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

  function back(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
    const hero = document.getElementById("hero");
    if (!hero) return;
    event.preventDefault();
    if (!prefersReducedMotion()) window.dispatchEvent(new Event("dust:rise"));
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
    hero.focus({ preventScroll: true });
    scrollToSection(hero, { duration: 1.6, easing: navigationEase, toTop: true });
  }

  return <>
    <section id="store" ref={store} tabIndex={-1} className={styles.store} aria-labelledby="store-heading" data-hud-index="06" data-hud-name={siteCopy.specimensName}>
      <h2 className="label" id="store-heading">{siteCopy.specimens}</h2>
      {merchandise.length ? <div className={styles.specimens}>{merchandise.map((item, i) =>
        <Specimen key={i} item={item} index={i} count={merchandise.length} />)}</div> :
        <div className={styles.merchBlock}>{<TextLink href={content.merchUrl}>{siteCopy.merch}</TextLink>}</div>}
    </section>

    <div className={styles.scanline} ref={scanline} hidden aria-hidden="true" />
    <section id="tickets" ref={tickets} tabIndex={-1} className={styles.tickets} aria-labelledby="tickets-heading"
      data-hud-index="07" data-hud-name={siteCopy.resolve} data-ticket-status={status}>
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
    <footer id="footer" ref={footer} className={styles.footer} data-hud-index="08" data-hud-name={siteCopy.restored}>
      <div className={styles.archiveFooter}>
        <div>
          <h2>{archiveFooter.contactHeading}</h2>
          <p className="label">{archiveFooter.contactLabel}</p>
          <address>
            {contact.people.map(person => <div key={person.href}>
              <p>{person.name}</p>
              <p>{person.role}</p>
              <TextLink href={person.href}>{person.phone}</TextLink>
            </div>)}
          </address>
        </div>
        <div>
          <h2>{archiveFooter.venueHeading}</h2>
          <p className="label">{content.editions.at(-1)?.title}</p>
          <p>{archiveFooter.venue.address}</p>
          <p>{archiveFooter.venue.parking}</p>
          <TextLink href={archiveFooter.venue.mapUrl}>{archiveFooter.venue.name}</TextLink>
        </div>
      </div>
      <div className={styles.footerSocial}>
        <p className="label">{archiveFooter.copyright}</p>
        <div><p className="label">{archiveFooter.socialHeading}</p>
        {contact.socials.map(link => <TextLink key={link.url} href={link.url}>{link.label}</TextLink>)}</div>
      </div>
      <div className={styles.footerField} id="footer-lattice" aria-hidden="true"><LatticeMark cols={24} rows={5} /></div>
      <div className={`label ${styles.footerRow}`}><KochiTime /><TextLink href="#hero" onClick={back}>{siteCopy.backToTop}</TextLink></div>
      <p className={styles.licence}>{siteCopy.licence}</p>
    </footer>
  </>;
}

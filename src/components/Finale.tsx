"use client";

import { nextFrame } from "@/lib/scroll";

import { ScrollTrigger } from "gsap/ScrollTrigger";
import { documentBox } from "@/lib/documentBox";
import { useEffect, useRef, type MouseEvent } from "react";
import { artwork, content, siteCopy, TODO, tba, type EventStatus, type MerchItem } from "@/content/content";
import { canHoverWithMotion, claimAnomaly, motionPriority, prefersReducedMotion, useReducedMotion } from "@/lib/motion";
import { finaleProgress } from "@/lib/finale";
import { navigationEase, scrollToSection } from "@/lib/scroll";
import { Corners } from "./global/Cursor";
import { TextLink } from "./global/Links";
import { PrimaryButton } from "./global/PrimaryButton";
import { LatticeMark } from "./LatticeMark";
import styles from "./finale.module.css";

const available = (value?: string): value is string => Boolean(value && !value.startsWith(TODO));
const merchandise = content.merch.filter(item => available(item.name));
const storeUrl = available(content.merchUrl) ? content.merchUrl : content.merch.find(item => available(item.url))?.url;

function Specimen({ item, index, count }: { item: MerchItem; index: number; count: number }) {
  const active = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => active.current?.(), []);
  const [photo, alternate] = item.images;
  const caption = <span className={styles.caption}>
    <span>{item.name}</span><span>{tba(item.price)}</span>
    <span>{String(index + 1).padStart(2, "0")}/{String(count).padStart(2, "0")}</span>
  </span>;
  const media = <span className={styles.media}
    onPointerEnter={event => {
      if (!available(alternate) || event.pointerType === "touch" || !canHoverWithMotion()) return;
      const node = event.currentTarget;
      const settle = () => { node.removeAttribute("data-slicing"); active.current?.(); active.current = undefined; };
      active.current = claimAnomaly(motionPriority.interaction, settle);
      if (active.current) node.dataset.slicing = "";
    }}
    onPointerLeave={event => { event.currentTarget.removeAttribute("data-slicing"); active.current?.(); active.current = undefined; }}
    onAnimationEnd={event => { event.currentTarget.removeAttribute("data-slicing"); active.current?.(); active.current = undefined; }}>
    {available(photo) ? <img src={photo} alt={item.name} width={800} height={640} loading="lazy" decoding="async" /> : <span className="label">{siteCopy.photoPending}</span>}
    {available(alternate) && <span className={styles.alternate} aria-hidden="true">
      {Array.from({ length: 5 }, (_, i) => <span key={i} style={{ clipPath: `inset(${20 * i}% 0 ${80 - 20 * i}% 0)` }}>
        <img src={alternate} alt="" width={800} height={640} loading="lazy" decoding="async" />
      </span>)}
    </span>}
  </span>;
  return <figure>{available(item.url) ? <a href={item.url} data-cursor="media" data-cursor-label={siteCopy.view} className={styles.specimenLink}>
    {media}</a> : media}<figcaption>{caption}</figcaption></figure>;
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
  const { event, contact } = content;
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
        <div className={styles.merchBlock}>{storeUrl ? <TextLink href={storeUrl}>{siteCopy.merch}</TextLink> :
          <p>{siteCopy.merch}<small className="label">{tba()}</small></p>}</div>}
    </section>
    {storeUrl && <a className={`label ${styles.chip}`} href={storeUrl}><Corners />{siteCopy.merchLive}</a>}
    <div className={styles.scanline} ref={scanline} hidden aria-hidden="true" />
    <section id="tickets" ref={tickets} tabIndex={-1} className={styles.tickets} aria-labelledby="tickets-heading"
      data-hud-index="07" data-hud-name={siteCopy.resolve} data-ticket-status={status}>
      <img className={styles.stillFigure} src={artwork.hero.portrait} width={artwork.subject.width} height={artwork.subject.height} loading="lazy" decoding="async" alt="" aria-hidden="true" />
      <div className={styles.booking}>
        <h2 className={styles.sr} id="tickets-heading">{siteCopy.navigation.tickets}</h2>
        <dl className={`label ${styles.metadata}`}>
          {[[siteCopy.date, event.date], [siteCopy.venue, event.venue], [siteCopy.time, event.time || TODO]].map(([name, value]) =>
            <div key={name}><dt>{name}</dt><dd>{tba(value)}</dd></div>)}
        </dl>
        {status === "open" ? <div id="ticket-border"><PrimaryButton wide href={ticketHref} onClick={reserve}>{siteCopy.reserve}</PrimaryButton></div> :
          status === "soldout" ? <div id="ticket-border"><PrimaryButton wide disabled>{siteCopy.soldOut}</PrimaryButton></div> :
            <div className={styles.pending} id="ticket-border">
              <p>{siteCopy.bookingSoon}</p><TextLink href={`mailto:${contact.email}`}>{siteCopy.notify}</TextLink>
            </div>}
      </div>
    </section>
    <footer id="footer" ref={footer} className={styles.footer} data-hud-index="08" data-hud-name={siteCopy.restored}>
      <address className={styles.contact}>
        <TextLink href={`mailto:${contact.email}`}>{contact.email}</TextLink>
        <div>
          {[[siteCopy.instagram, contact.instagram], [siteCopy.linkedin, contact.linkedin]].map(([label, url]) =>
            available(url) ? <TextLink key={label} href={url}>{label}</TextLink> : <span className={styles.pendingContact} key={label}>{label} <small>{tba()}</small></span>)}
        </div>
      </address>
      <div className={styles.footerField} id="footer-lattice" aria-hidden="true"><LatticeMark cols={24} rows={5} /></div>
      <div className={`label ${styles.footerRow}`}><KochiTime /><TextLink href="#hero" onClick={back}>{siteCopy.backToTop}</TextLink></div>
      <p className={styles.licence}>{siteCopy.licence}</p>
    </footer>
  </>;
}

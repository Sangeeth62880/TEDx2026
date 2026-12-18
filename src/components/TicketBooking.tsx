"use client";

import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { artwork, content, siteCopy, tba, type EventStatus, type TicketTier } from "@/content/content";
import { claimAnomaly, hasActiveAnomaly, hasFinePointer, motionPriority, prefersReducedMotion, useReducedMotion } from "@/lib/motion";
import { scrambleText } from "@/lib/scramble";
import { TextLink } from "./global/Links";
import { PrimaryButton } from "./global/PrimaryButton";
import { SliceRevealBands } from "./global/TextEffects";
import { TicketPortrait } from "./TicketPortrait";
import styles from "./tickets.module.css";

const copy = siteCopy.booking;
const { event, contact } = content;
const barcode = [...event.title].flatMap((letter, index) => {
  const seed = Math.imul(letter.charCodeAt(0), 97 + index * 83);
  return Array.from({ length: 8 }, (_, bar) => 1 + ((seed >> (bar % 8)) & 3));
});

function Value({ value }: { value?: string }) {
  const text = tba(value);
  return <span data-tba={text === "TBA" || undefined}>{text}</span>;
}

function Redaction({ label, value, nearby, valid }: { label: string; value: string; nearby: boolean; valid: boolean }) {
  const [touched, setTouched] = useState(false);
  const [focused, setFocused] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const text = useRef<HTMLSpanElement>(null);
  const resolved = valid || nearby || touched || focused;
  const reduced = useReducedMotion();
  const next = resolved ? value : copy.mask;

  useEffect(() => {
    const span = text.current!;
    if (resolved && !valid && !reduced) return scrambleText(span, next, motionPriority.interaction, 4);
    span.textContent = next;
  }, [next, reduced, resolved, valid]);
  useEffect(() => () => clearTimeout(timer.current), []);

  return <button type="button" className={styles.redaction} data-pass-field
    data-resolved={resolved ? "" : undefined} aria-label={`${label} ${resolved ? value : copy.redacted}`}
    onFocus={event => setFocused(event.currentTarget.matches(":focus-visible"))}
    onBlur={() => setFocused(false)}
    onClick={() => {
      setTouched(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setTouched(false), 2000);
    }}>
    <span>{label}</span><span ref={text} aria-hidden="true" data-tba={resolved && next === "TBA" || undefined}>{copy.mask}</span>
  </button>;
}

function TicketPass({ access, valid, revealAccess }: { access: string; valid: boolean; revealAccess: boolean }) {
  const pass = useRef<HTMLElement>(null);
  const scan = useRef<HTMLSpanElement>(null);
  const [nearby, setNearby] = useState<number>();
  const reduced = useReducedMotion();

  useEffect(() => {
    const fields = Array.from(pass.current!.querySelectorAll("[data-pass-field]"));
    let x = -Infinity, y = -Infinity;
    function measure() {
      let nearest = -1, distance = 120;
      fields.forEach((field, index) => {
        const box = field.getBoundingClientRect();
        const delta = Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom));
        if (delta < distance && box.bottom >= 0 && box.top < innerHeight) {
          nearest = index;
          distance = delta;
        }
      });
      setNearby(nearest);
    }
    function point(event: PointerEvent) {
      const root = document.documentElement;
      if (!hasFinePointer() || event.pointerType === "touch" ||
          root.hasAttribute("data-ticket-boot") || root.hasAttribute("data-ticket-lock")) return;
      x = event.clientX;
      y = event.clientY;
      measure();
    }
    function clear() { x = y = -Infinity; setNearby(undefined); }
    function leave(event: PointerEvent) { if (!event.relatedTarget) clear(); }
    window.addEventListener("pointermove", point, { passive: true });
    window.addEventListener("pointerout", leave);
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("pointermove", point);
      window.removeEventListener("pointerout", leave);
      window.removeEventListener("scroll", measure);
      window.removeEventListener("blur", clear);
    };
  }, []);

  useEffect(() => {
    if (reduced) return;
    const node = scan.current!;
    let stroke: Animation | undefined;
    let release: (() => void) | undefined;
    const settle = () => { stroke?.cancel(); release?.(); release = undefined; };
    const timer = setInterval(() => {
      const rect = pass.current!.getBoundingClientRect();
      if (hasActiveAnomaly() || document.hidden || rect.bottom <= 0 || rect.top >= innerHeight) return;
      release = claimAnomaly(motionPriority.hud, settle);
      if (!release) return;
      stroke = node.animate([{ opacity: .12, transform: "translateY(0)" }, { opacity: .12, transform: `translateY(${rect.height}px)` }],
        { duration: 1000, easing: "steps(48, end)" });
      stroke.onfinish = settle;
    }, 10000);
    return () => { clearInterval(timer); settle(); };
  }, [reduced]);

  return <article ref={pass} data-ticket-pass className={styles.pass} aria-label={copy.subjectId}>
    <header className={styles.passHeader}>
      {/* This is the unmodified official vector from the shared footer. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={artwork.footerWordmark} alt={artwork.logo.alt} />
      <span>{event.title}</span>
      {valid && <span className={styles.valid} role="status">{copy.valid}</span>}
    </header>
    <TicketPortrait />
    <div className={styles.fields}>
      <Redaction label={copy.name} value={copy.you} nearby={nearby === 0} valid={valid} />
      <Redaction label={copy.access} value={access} nearby={nearby === 1 || revealAccess} valid={valid} />
      <p><span>{siteCopy.date}</span><Value value={event.date} /></p>
      <p><span>{siteCopy.venue}</span><Value value={event.venue} /></p>
    </div>
    <div className={styles.serial} aria-hidden="true">
      <div className={styles.barcode}>{barcode.map((width, index) => <i key={index} style={{ flexGrow: width }} />)}</div>
      <span>{copy.serial} {valid ? tba() : copy.serialMask}</span>
    </div>
    <span className={styles.scan} ref={scan} aria-hidden="true" />
  </article>;
}

export function TicketBooking({ status, url, tiers }: { status: EventStatus; url?: string; tiers: TicketTier[] }) {
  const frame = useRef<HTMLElement>(null);
  const [selected, select] = useState<number>();
  const [valid, setValid] = useState(false);
  const [revealAccess, setRevealAccess] = useState(false);
  const accessTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const handoff = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const tab = useRef<Window | null>(null);

  useLayoutEffect(() => {
    const node = frame.current!;
    let finish: ReturnType<typeof setTimeout>;
    function entrance() {
      node.dataset.ticketEntry = "slicing";
      finish = setTimeout(() => {
        node.dataset.ticketEntry = "resolving";
        window.dispatchEvent(new Event("tickets:portrait"));
      }, 180);
    }
    window.addEventListener("tickets:entrance", entrance);
    return () => {
      clearTimeout(finish);
      window.removeEventListener("tickets:entrance", entrance);
      clearTimeout(handoff.current);
      clearTimeout(accessTimer.current);
      tab.current?.close();
    };
  }, []);

  function selectTier(index: number) {
    select(index);
    setRevealAccess(true);
    clearTimeout(accessTimer.current);
    accessTimer.current = setTimeout(() => setRevealAccess(false), 2000);
  }

  function reserve(click: MouseEvent<HTMLElement>) {
    if (!url || click.metaKey || click.ctrlKey || click.altKey || click.shiftKey) return;
    if (handoff.current) { click.preventDefault(); return; }
    setValid(true);
    if (prefersReducedMotion()) return;
    const box = click.currentTarget.getBoundingClientRect();
    const x = click.detail === 0 ? box.left + box.width / 2 : click.clientX;
    const y = click.detail === 0 ? box.top + box.height / 2 : click.clientY;
    window.dispatchEvent(new CustomEvent("dust:burst", { detail: { x, y } }));
    // Reserve the tab during the user's activation so the delayed handoff survives popup blocking.
    const destination = window.open("", "_blank");
    if (!destination) return;
    click.preventDefault();
    destination.opener = null;
    tab.current = destination;
    handoff.current = setTimeout(() => {
      handoff.current = undefined;
      tab.current = null;
      if (destination.closed) return;
      const link = destination.document.createElement("a");
      link.href = url;
      link.rel = "noopener noreferrer";
      link.referrerPolicy = "no-referrer";
      destination.document.body.append(link);
      link.click();
    }, 450);
  }

  return <>
    <section className={styles.frame} ref={frame} id="tickets" data-ticket-frame data-route-entry tabIndex={-1} aria-labelledby="tickets-title">
      <div className={styles.intro}>
        <p className={`label ${styles.eyebrow}`}>01 / {siteCopy.resolve}</p>
        <h1 id="tickets-title" className={`display ${styles.title}`}>
          <span>{copy.title}</span><span className={styles.titleBands} aria-hidden="true"><SliceRevealBands text={copy.title} /></span>
        </h1>
        <dl className={`label ${styles.details}`}>
          {[[siteCopy.date, event.date], [siteCopy.time, event.time], [siteCopy.venue, event.venue]].map(([label, value]) =>
            <div key={label}><dt>{label}</dt><dd><Value value={value} /></dd></div>)}
        </dl>
        <p className={`label ${styles.questions}`}>{copy.questions} <TextLink href={`mailto:${contact.email}`} arrow="">{contact.email}</TextLink></p>
      </div>
      <div className={styles.passDock}>
        <TicketPass access={tba(selected === undefined ? tiers.find(tier => tier.available && tier.name.toLowerCase() === "general")?.name : tiers[selected]?.name)} valid={valid} revealAccess={revealAccess} />
      </div>
      {tiers.length > 0 && <fieldset className={`label ${styles.tiers}`} role="radiogroup" aria-labelledby="ticket-tiers-label">
        <legend id="ticket-tiers-label">{copy.tiers}</legend>
        {tiers.map((tier, index) => <label key={`${tier.name}-${index}`}>
          <input type="radio" name="ticket-tier" value={index} disabled={!tier.available} checked={selected === index}
            onChange={() => selectTier(index)} />
          <span className={styles.tierIndex} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
          <span>{tier.name}{tier.note && tba(tier.note) !== "TBA" && <small>{tier.note}</small>}</span>
          {tier.price && tba(tier.price) !== "TBA" && <span>{tier.price}</span>}
        </label>)}
      </fieldset>}
    </section>
    <section className={styles.booking} data-booking-status={status} aria-label={siteCopy.navigation.tickets}>
      <PrimaryButton wide arrow={status === "soon" ? "" : "→"} href={status === "open" ? url : undefined}
        newTab={status === "open"} onClick={status === "open" ? reserve : undefined}
        disabled={status === "soldout"} isSoldOut={status === "soldout"} inactive={status === "soon"}>
        {status === "open" ? siteCopy.reserve : status === "soldout" ? siteCopy.soldOut : copy.soon}
      </PrimaryButton>
      {status === "soon" && <p className="label">
        <TextLink href={`mailto:${contact.email}?subject=${encodeURIComponent(copy.subject)}`}>{copy.notify}</TextLink>
      </p>}
    </section>
  </>;
}

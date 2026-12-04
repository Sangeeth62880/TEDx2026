"use client";

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { artwork, content, siteCopy, tba, type EventStatus } from "@/content/content";
import { prefersReducedMotion } from "@/lib/motion";
import { navigationEase, scrollToSection } from "@/lib/scroll";
import { TextLink } from "./global/Links";
import { PrimaryButton } from "./global/PrimaryButton";
import { resolveTicketStatus, hasTicketUrl } from "@/lib/finale";
import { anomalyCell } from "@/gl/targets";
import { LatticeMark } from "./LatticeMark";
import styles from "./finale.module.css";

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
  return <span>{siteCopy.kochi} <time ref={clock}>—</time> {siteCopy.footer.zone}</span>;
}

const { navigation, footer: labels } = siteCopy;
const navigationKeys = ["about", "speakers", "journey", "team", "merch", "tickets"] as const;
const columns = 24, rows = 5;
const cross = anomalyCell(columns, rows);
const crossPosition = {
  "--cross-x": `calc(${(cross.col + .5) / columns * 100}% + ${cross.offset}px)`,
  "--cross-y": `calc(${(cross.row + .5) / rows * 100}% + ${cross.offset}px)`,
} as CSSProperties;

export function SiteFooter({ home = false, status = resolveTicketStatus(content.event) }: { home?: boolean; status?: EventStatus }) {
  const { contact, event, footer: archiveFooter } = content;
  const top = home ? "hero" : "merch";
  const venue = archiveFooter.venue;
  const venueName = tba(venue.name);
  const venueAddress = tba(venue.address);
  const streetAddress = venueAddress.startsWith(venueName + ", ") ? venueAddress.slice(venueName.length + 2) : venueAddress;
  const tickets = home ? "#tickets" : "/#tickets";
  const bookingOpen = status === "open" && hasTicketUrl(event.ticketUrl);
  const bookingLabel = status === "open" ? siteCopy.reserve : status === "soldout" ? siteCopy.soldOut : siteCopy.bookingSoon;
  const footer = useRef<HTMLElement>(null);
  const [found, setFound] = useState(false);

  useEffect(() => {
    const visibility = new IntersectionObserver(([entry]) => {
      document.documentElement.toggleAttribute("data-footer-visible", entry.isIntersecting);
    });
    visibility.observe(footer.current!);
    return () => {
      visibility.disconnect();
      document.documentElement.removeAttribute("data-footer-visible");
    };
  }, []);

  function back(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
    const hero = document.getElementById(top);
    if (!hero) return;
    event.preventDefault();
    if (!prefersReducedMotion()) window.dispatchEvent(new Event("dust:rise"));
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
    hero.focus({ preventScroll: true });
    scrollToSection(hero, { duration: 1.6, easing: navigationEase, toTop: true });
  }

  function book(event: MouseEvent<HTMLElement>) {
    if (bookingOpen || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey || !home) return;
    const section = document.getElementById("tickets");
    if (!section) return;
    event.preventDefault();
    if (location.hash !== tickets) history.pushState(null, "", tickets);
    section.focus({ preventScroll: true });
    scrollToSection(section);
  }

  return (
    <footer id="footer" ref={footer} className={styles.footer} data-hud-index={home ? "07" : undefined} data-hud-name={home ? siteCopy.restored : undefined}>
      <div className={styles.wordmark} data-footer-wordmark>
        <img src={artwork.footerWordmark} width={artwork.logo.width} height={artwork.logo.height} alt={artwork.logo.alt} decoding="async" />
      </div>
      <div className={styles.footerColumns}>
        <nav aria-labelledby="footer-navigation">
          <h2 className="label" id="footer-navigation">{labels.navigate}</h2>
          <ul className={styles.navigation}>{navigationKeys.map(key => (
            <li key={key}><TextLink clientRoute arrow="" href={key === "merch" ? "/merch" : `${home ? "" : "/"}#${key}`}>{navigation[key]}</TextLink></li>
          ))}</ul>
        </nav>
        <section>
          <h2 className="label">{labels.contact}</h2>
          <address>
            <TextLink href={`mailto:${contact.email}`} arrow="">{contact.email}</TextLink>
            {contact.people.map(person => <div key={person.href} className={styles.organiser}>
              <p>{person.name}</p>
              <p>{person.role}</p>
              <TextLink href={person.href} arrow="">{person.phone}</TextLink>
            </div>)}
          </address>
        </section>
        <section>
          <h2 className="label">{labels.follow}</h2>
          <ul>{contact.socials.map(link => <li key={link.url}><TextLink href={link.url} newTab>{link.label}</TextLink></li>)}</ul>
        </section>
        <section>
          <h2 className="label">{labels.venue}</h2>
          <address>
            {venueName === "TBA" ? <p className="label" data-tba>{venueName}</p> :
              <TextLink href={venue.mapUrl} newTab>{venueName}</TextLink>}
            {streetAddress !== "TBA" && <p className={styles.venueAddress}>{streetAddress}</p>}
            <p className={styles.parking}>{venue.parking}</p>
          </address>
        </section>
      </div>
      <div className={styles.ticketEcho} data-footer-ticket-status={status}>
        <PrimaryButton slim href={bookingOpen ? event.ticketUrl : tickets} newTab={bookingOpen} clientRoute={!home && !bookingOpen} disabled={status === "soldout"} onClick={book}>{bookingLabel}</PrimaryButton>
      </div>
      <div className={styles.footerField} id="footer-lattice" style={crossPosition}>
        <LatticeMark cols={columns} rows={rows} missing />
        <button type="button" className={styles.footerCross} aria-label={labels.anomaly} aria-pressed={found}
          onPointerEnter={event => { if (event.pointerType !== "touch" && !prefersReducedMotion()) setFound(true); }}
          onClick={() => setFound(true)}><span aria-hidden="true">+</span></button>
        {found && <p className={`label ${styles.footerFound}`} role="status">{siteCopy.anomalyFound}</p>}
      </div>
      <div className={`label ${styles.footerRow}`}>
        <KochiTime />
        <TextLink href={`#${top}`} onClick={back} arrow="^">{siteCopy.backToTop}</TextLink>
        <p className={styles.licence}>{siteCopy.licence}</p>
        <p className={styles.copyright}>{labels.copyright}</p>
      </div>
    </footer>
  );
}

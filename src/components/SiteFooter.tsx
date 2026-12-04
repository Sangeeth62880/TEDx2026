"use client";

import { useEffect, useRef, type MouseEvent } from "react";
import { content, siteCopy } from "@/content/content";
import { prefersReducedMotion } from "@/lib/motion";
import { navigationEase, scrollToSection } from "@/lib/scroll";
import { TextLink } from "./global/Links";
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
  return <span>{siteCopy.kochi} <time ref={clock}>—</time></span>;
}

export function SiteFooter({ home = false }: { home?: boolean }) {
  const { contact, footer: archiveFooter } = content;
  const top = home ? "hero" : "merch";

  function back(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
    const hero = document.getElementById(top);
    if (!hero) return;
    event.preventDefault();
    if (home && !prefersReducedMotion()) window.dispatchEvent(new Event("dust:rise"));
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
    hero.focus({ preventScroll: true });
    scrollToSection(hero, { duration: 1.6, easing: navigationEase, toTop: true });
  }

  return <footer id="footer" className={styles.footer} data-hud-index={home ? "07" : undefined} data-hud-name={home ? siteCopy.restored : undefined}>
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
      <div className={`label ${styles.footerRow}`}><KochiTime /><TextLink href={`#${top}`} onClick={back}>{siteCopy.backToTop}</TextLink></div>
      <p className={styles.licence}>{siteCopy.licence}</p>
    </footer>;
}

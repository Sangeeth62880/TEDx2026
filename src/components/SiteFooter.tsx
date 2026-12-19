"use client";

import { useEffect, useRef, type MouseEvent } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { artwork, content, siteCopy } from "@/content/content";
import { siteFooter } from "@/config/footer";
import { useReducedMotion } from "@/lib/motion";
import { navigationEase, scrollToSection } from "@/lib/scroll";
import { FooterWordmark } from "./FooterWordmark";
import { followAnchor } from "./global/Links";
import { PrimaryButton } from "./global/PrimaryButton";
import { RouteLink } from "./RouteStage";
import styles from "./site-footer.module.css";

const { contacts, copy, email, enter, event, links, wordmark } = siteFooter;
// Widened, so an empty value still type-checks as a string.
const venue: Record<keyof typeof siteFooter.venue, string> = siteFooter.venue;
const socials = (Object.entries(siteFooter.socials) as [keyof typeof siteFooter.socials, string][]).filter(([, url]) => url);

function ExternalLink({ href, children }: { href: string; children: string }) {
  return <a className={styles.external} href={href} target="_blank" rel="noopener noreferrer" aria-label={`${children} (${copy.newTab})`} data-cursor="link">{children} <span aria-hidden="true">↗</span></a>;
}

export function SiteFooter({ home = false, tickets = false, team = false, ambassador = false, index }: { home?: boolean; tickets?: boolean; team?: boolean; ambassador?: boolean; index?: string }) {
  const footer = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const top = home ? "hero" : tickets ? "tickets-page" : team ? "team" : ambassador ? "ambassador" : "merch";

  useEffect(() => {
    const root = footer.current!;
    const visibility = new IntersectionObserver(([entry]) => {
      // The HUD steps aside for the footer.
      document.documentElement.toggleAttribute("data-footer-visible", entry.isIntersecting);
      if (entry.isIntersecting) root.setAttribute("data-seen", "");
    });
    visibility.observe(root);
    return () => {
      visibility.disconnect();
      document.documentElement.removeAttribute("data-footer-visible");
    };
  }, []);

  useEffect(() => {
    if (reduced) return;
    gsap.registerPlugin(ScrollTrigger);
    const root = footer.current!;
    const context = gsap.context(() => {
      // Both refresh after Journey's pin, which moves everything below it. A footer too short to reach `to` ends with the page.
      gsap.timeline({ scrollTrigger: { trigger: root, start: `top ${enter.from * 100}%`, end: `clamp(top ${enter.to * 100}%)`, scrub: true, refreshPriority: -1 } })
        .fromTo("[data-footer-hair]", { scaleX: 0 }, { scaleX: 1, duration: enter.hairline, ease: "none" }, 0)
        .fromTo("[data-footer-column]", { opacity: 0, y: enter.shiftPx }, { opacity: 1, y: 0, duration: enter.column, stagger: enter.stagger, ease: "power2.out" }, enter.hairline / 2);

      const { letter, stagger } = wordmark;
      gsap.timeline({ scrollTrigger: { trigger: "[data-footer-wordmark]", start: "top bottom", endTrigger: root, end: "bottom bottom", scrub: true, refreshPriority: -1 } })
        .fromTo("[data-footer-letter]", { yPercent: 100 }, { yPercent: 0, duration: letter, stagger, ease: "power3.out" }, 0);
    }, root);
    return () => context.revert();
  }, [reduced]);

  function back(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
    const start = document.getElementById(top);
    if (!start) return;
    event.preventDefault();
    if (location.hash) history.replaceState(history.state, "", location.pathname + location.search);
    start.focus({ preventScroll: true });
    scrollToSection(start, { duration: siteFooter.backToTopS, easing: navigationEase, toTop: true });
  }

  return <footer id="footer" ref={footer} className={styles.footer} data-reduced={reduced || undefined}
    data-hud-index={home ? index : undefined} data-hud-name={home ? siteCopy.restored : undefined}>
    <i className={styles.hair} data-footer-hair aria-hidden="true" />
    <div className={styles.details}>
      <section className={styles.contact} aria-labelledby="footer-contact" data-footer-column>
        <h2 id="footer-contact" className={`display ${styles.heading}`}>{copy.contactHeading}</h2>
        <address>
          <ul role="list" className={styles.people}>{contacts.map((person, index) => <li key={index}>
            <p className={`display ${styles.name}`}>{person.name}</p>
            <p className={styles.muted}>{person.role}</p>
            <i className={styles.rule} aria-hidden="true" />
            <a className={styles.phone} href={`tel:${person.phone.replace(/\s/g, "")}`} data-cursor="link">{person.phone}</a>
          </li>)}</ul>
          <p className={styles.muted}>{copy.write}</p>
          <a href={`mailto:${email}`} data-cursor="link">{email}</a>
        </address>
      </section>
      <section className={styles.venue} aria-labelledby="footer-venue">
        <div data-footer-column>
          <h2 id="footer-venue" className={`display ${styles.heading}`}>{copy.venueHeading}</h2>
          <p className={styles.date}>{[event.dateLabel, event.timeLabel].filter(Boolean).join(" · ")}</p>
          <address>
            <p className={`display ${styles.name}`}>{venue.name}</p>
            <p className={styles.muted}>{venue.address}</p>
            <div className={styles.parking}>
              <p className={styles.muted}>{venue.note}</p>
              {venue.mapsUrl && <ExternalLink href={venue.mapsUrl}>{copy.maps}</ExternalLink>}
            </div>
          </address>
        </div>
        {/* The cursor locks onto the frame, because the embed swallows the pointer. */}
        {venue.mapEmbedUrl && <div className={styles.map} data-cursor="link" data-footer-column>
          <iframe src={venue.mapEmbedUrl} title={copy.map} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
        </div>}
      </section>
    </div>
    <div className={styles.site} data-footer-column>
      <div className={styles.brand}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.logo} src={artwork.footerWordmark} alt={artwork.logo.alt} width={artwork.logo.width} height={artwork.logo.height} loading="lazy" />
        <p className={styles.muted}>{siteCopy.licence}</p>
      </div>
      <nav aria-label={copy.navigation}>
        <ul role="list">{links.map(key => <li key={key}>
          <RouteLink href={key === "team" || key === "merch" || key === "ambassador" ? `/${key}` : `${home ? "" : "/"}#${key}`} data-cursor="link" onClick={followAnchor}>{siteCopy.navigation[key]}</RouteLink>
        </li>)}</ul>
      </nav>
      <div className={styles.follow}>
        <ul role="list">{socials.map(([key, url]) => <li key={key}><ExternalLink href={url}>{copy.socials[key]}</ExternalLink></li>)}</ul>
        {!tickets && <PrimaryButton href="/tickets" clientRoute>{siteCopy.navigation.tickets}</PrimaryButton>}
      </div>
    </div>
    <FooterWordmark title={content.event.title} />
    <div className={styles.base}>
      <p>{copy.copyright}</p>
      <a href={`#${top}`} onClick={back} data-cursor="link">{siteCopy.backToTop} <span aria-hidden="true">↑</span></a>
    </div>
  </footer>;
}

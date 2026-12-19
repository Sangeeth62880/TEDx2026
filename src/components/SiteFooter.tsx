"use client";

import { useEffect, useRef, type MouseEvent } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { artwork, content, siteCopy, tba } from "@/content/content";
import { siteFooter } from "@/data/footer";
import { useReducedMotion } from "@/lib/motion";
import { navigationEase, scrollToSection } from "@/lib/scroll";
import { FooterWordmark } from "./FooterWordmark";
import { followAnchor } from "./global/Links";
import { PrimaryButton } from "./global/PrimaryButton";
import { RouteLink } from "./RouteStage";
import styles from "./site-footer.module.css";

const { copy, enter, links, wordmark } = siteFooter;
const socials = siteFooter.socials.filter(link => link.url.startsWith("https://"));

export function SiteFooter({ home = false, tickets = false, team = false, ambassador = false, index }: { home?: boolean; tickets?: boolean; team?: boolean; ambassador?: boolean; index?: string }) {
  const footer = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const top = home ? "hero" : tickets ? "tickets" : team ? "team" : ambassador ? "ambassador" : "merch";
  const { contact, event } = content;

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

      const { letter, stagger, recede } = wordmark;
      const rise = gsap.timeline({ scrollTrigger: { trigger: "[data-footer-wordmark]", start: "top bottom", endTrigger: root, end: "bottom bottom", scrub: true, refreshPriority: -1 } })
        .fromTo("[data-footer-letter]", { yPercent: 100 }, { yPercent: 0, duration: letter, stagger, ease: "power3.out" }, 0);
      const above = document.querySelector("[data-footer-recede]");
      if (above) rise.fromTo(above, { opacity: 1, y: 0 }, { opacity: recede.opacity, y: recede.shiftPx, duration: rise.duration(), ease: "none" }, 0);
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
    <div className={styles.columns}>
      <div data-footer-column>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.logo} src={artwork.footerWordmark} alt={artwork.logo.alt} width={artwork.logo.width} height={artwork.logo.height} loading="lazy" />
        <p className={styles.licence}>{siteCopy.licence}</p>
      </div>
      <nav data-footer-column aria-label={copy.navigation}>
        <ul role="list">{links.map(key => <li key={key}>
          <RouteLink href={key === "team" || key === "merch" || key === "ambassador" ? `/${key}` : `${home ? "" : "/"}#${key}`} data-cursor="link" onClick={followAnchor}>{siteCopy.navigation[key]}</RouteLink>
        </li>)}</ul>
      </nav>
      <div data-footer-column>
        <p>{tba(event.date)}</p>
        <address>
          <p className={styles.address}>{copy.address}</p>
          <a href={`mailto:${contact.email}`} data-cursor="link">{contact.email}</a>
          <ul role="list" className={styles.socials}>{socials.map(link => <li key={link.label}>
            <a href={link.url} target="_blank" rel="noopener" data-cursor="link">{link.label}</a>
          </li>)}</ul>
        </address>
        {!tickets && <div className={styles.tickets}><PrimaryButton href="/tickets" clientRoute>{siteCopy.navigation.tickets}</PrimaryButton></div>}
      </div>
    </div>
    <FooterWordmark title={event.title} />
    <div className={styles.base}>
      <p>{copy.copyright}</p>
      <a href={`#${top}`} onClick={back} data-cursor="link">{siteCopy.backToTop} <span aria-hidden="true">↑</span></a>
    </div>
  </footer>;
}

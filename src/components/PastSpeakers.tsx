"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { countdownSection } from "@/data/countdown";
import { useReducedMotion } from "@/lib/motion";
import { siteCopy, tba, type Edition } from "@/content/content";
import { DustImage } from "./DustImage";
import styles from "./speakers.module.css";

export function PastSpeakers({ edition }: { edition: Edition }) {
  const section = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();

  // The countdown's grid lands on this section's top rule; the rule, heading and cards then rise with the scroll.
  useEffect(() => {
    if (reduced) return;
    gsap.registerPlugin(ScrollTrigger);
    const root = section.current!, { rule, head, card } = countdownSection.arrival;
    const window = (trigger: Element, { from, to }: { from: number; to: number }, later = 0): ScrollTrigger.Vars =>
      // Refreshed after Journey's pin, which moves everything below it.
      ({ trigger, start: `top ${(from - later) * 100}%`, end: `top ${(to - later) * 100}%`, scrub: true, refreshPriority: -1 });
    const context = gsap.context(() => {
      gsap.fromTo(root, { "--rule": 0 }, { "--rule": 1, ease: "none", scrollTrigger: window(root, rule) });
      gsap.timeline({ scrollTrigger: window(root, head) })
        .fromTo("[data-archive-title]", { yPercent: 110 }, { yPercent: 0, duration: 1, ease: "power3.out" }, 0)
        .fromTo("[data-archive-edition]", { opacity: 0 }, { opacity: 1, duration: .6, ease: "none" }, .4);
      for (const item of root.querySelectorAll<HTMLElement>("[data-archive-card]")) {
        const column = Math.round((item.offsetLeft - root.offsetLeft) / Math.max(1, item.offsetWidth));
        gsap.fromTo(item.children, { opacity: 0, y: card.shiftPx }, { opacity: 1, y: 0, ease: "power2.out", scrollTrigger: window(item, card, column * card.columnLag) });
      }
    }, root);
    return () => context.revert();
  }, [reduced]);

  return <section id="past-speakers" ref={section} tabIndex={-1} className={styles.archive} aria-labelledby="past-speakers-heading"
    data-hud-index="05" data-hud-name={siteCopy.pastSpeakers}>
    <header className={styles.archiveHead}>
      <h2 id="past-speakers-heading" className={`display ${styles.archiveTitle}`}><span data-archive-title>{siteCopy.pastSpeakers}</span></h2>
      <p className={`label ${styles.edition}`} data-archive-edition><strong>{edition.name}</strong><span>{tba(edition.date)}</span></p>
    </header>
    <ul className={styles.archiveGrid} role="list">
      {edition.speakers.map(speaker => <li key={speaker.name} className={styles.archiveCard} data-archive-card>
        {speaker.photo && <DustImage photo={speaker.photo} className={styles.archivePhoto} transition="static"
          imageProps={{ alt: "", sizes: "(max-width: 47.99rem) 27vw, (max-width: 63.99rem) 45vw, 30vw" }} />}
        <div className={styles.archiveCopy}>
          <h3>{tba(speaker.name)}</h3>
          <p className={`label ${styles.archiveRole}`}>{tba(speaker.role)}</p>
          <p>{tba(speaker.bio)}</p>
        </div>
      </li>)}
    </ul>
  </section>;
}

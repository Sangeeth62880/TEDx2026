"use client";

import { useEffect, useRef } from "react";
import { siteCopy } from "@/content/content";
import { countdown, type eventInterlude } from "@/lib/eventInterlude";
import { WordScrub } from "./global/TextEffects";
import styles from "./finale.module.css";

export function VenueInterlude({ schedule }: { schedule: NonNullable<ReturnType<typeof eventInterlude>> }) {
  const clock = useRef<HTMLOutputElement>(null);
  const { start, end } = schedule;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function tick() {
      const now = Date.now();
      clock.current!.textContent = countdown(now, start, end);
      if (now < end) timer = setTimeout(tick, now < start ? 1000 - (now % 1000) : end - now);
    }
    tick();
    return () => clearTimeout(timer);
  }, [start, end]);

  return <section id="venue" className={styles.interlude} aria-label={siteCopy.venue}
    data-hud-index="06" data-hud-name={siteCopy.venue}>
    <time dateTime={schedule.date} className={styles.interludeDate}>{schedule.numerals}</time>
    <WordScrub text={schedule.venue} className={styles.interludeVenue} />
    <output className="label" ref={clock} aria-live="off" />
  </section>;
}

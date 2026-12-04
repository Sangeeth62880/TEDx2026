"use client";

import { useEffect, useRef, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { content, siteCopy, tba } from "@/content/content";
import { clampUnit } from "@/lib/baseline";
import { claimAnomaly, motionPriority, useReducedMotion } from "@/lib/motion";
import { scrambleText } from "@/lib/scramble";
import { DustImage, type DustImageControl } from "./DustImage";
import styles from "../../app/foundation.module.css";

const editions = content.editions;
const photos = editions.map(edition => edition.photos[edition.year === 2024 ? 2 : 0]);
const last = editions.length - 1;
const glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const ordinal = (value: number) => String(value).padStart(2, "0");
const change = (from: number, amount: number) => (from + amount + editions.length) % editions.length;

export function AboutPlate({ mobileIndex }: { mobileIndex?: number }) {
  const reduced = useReducedMotion();
  const mobile = mobileIndex !== undefined;
  const figure = useRef<HTMLElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const control = useRef<DustImageControl | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [index, setIndex] = useState(mobileIndex ?? 0);
  const current = useRef(index);
  const overridden = useRef(false);
  const cancelCaption = useRef<() => void>(undefined);

  useEffect(() => () => cancelCaption.current?.(), []);

  function choose(next: number) {
    current.current = next;
    setIndex(next);
  }

  useEffect(() => {
    if (reduced) {
      overridden.current = false;
      current.current = mobileIndex ?? 0;
      setIndex(current.current);
      return;
    }
    const node = figure.current!;
    const surface = plate.current!;
    const section = node.closest<HTMLElement>("#about")!;
    const media = matchMedia("(max-width: 47.99rem)");
    let trigger: ScrollTrigger | undefined;
    let release: (() => void) | undefined;
    let lastProgress = -1, lastFrom = -1, lastTo = -1;
    let interrupted = false;
    let previousBeat = -1;
    function relinquish() {
      release?.();
      release = undefined;
    }
    function publish(from: number, to: number, p: number) {
      if (from === lastFrom && to === lastTo && p === lastProgress) return;
      lastFrom = from; lastTo = to; lastProgress = p;
      control.current?.pair(from, to, p);
      const selected = p < .5 ? from : to;
      if (current.current !== selected) choose(selected);
      surface.dataset.plateProgress = p.toFixed(3);
      surface.dataset.plateFrom = String(from);
      surface.dataset.plateTo = String(to);
      surface.toggleAttribute("data-plate-travel", !mobile && from !== to && p > 0 && p < 1);
      window.dispatchEvent(new Event("dust:wake"));
    }
    function paint(self: ScrollTrigger) {
      const position = self.progress * editions.length;
      const beat = mobile ? mobileIndex! : Math.min(last, Math.floor(position));
      if (beat !== previousBeat) {
        interrupted = false;
        previousBeat = beat;
      }
      if (mobile && overridden.current) return;
      const from = mobile ? Math.max(0, beat - 1) : beat;
      const to = mobile ? beat : Math.min(last, beat + 1);
      const p = from === to ? 1 : mobile ? self.progress : clampUnit((position - beat - .58) / .39);
      if (p === 0 || p === 1 || from === to) {
        relinquish();
        interrupted = false;
      } else if (!release && !interrupted) {
        const settle = () => {
          relinquish();
          interrupted = true;
          if (!overridden.current) publish(from, to, 1);
        };
        release = claimAnomaly(motionPriority.scroll, settle);
        interrupted = !release;
      }
      publish(from, to, interrupted ? 1 : p);
      if (p > .5 && p < .86 && label.current && !interrupted) {
        const title = tba(editions[to].title).toUpperCase();
        const resolved = Math.floor(title.length * (p - .5) / .36);
        const frame = Math.floor(p * 17);
        label.current.textContent = Array.from(title, (character, charIndex) =>
          charIndex < resolved || !/[A-Z0-9]/.test(character)
            ? character : glyphs[(charIndex * 13 + frame * 7) % glyphs.length]).join("");
      } else if (label.current) label.current.textContent = tba(editions[current.current].title).toUpperCase();
    }
    function connect() {
      relinquish();
      trigger?.kill();
      lastProgress = -1;
      if (mobile !== media.matches) return;
      trigger = ScrollTrigger.create(mobile ? {
        trigger: node, start: "top 96%", end: "top 48%", onUpdate: paint, onRefresh: paint,
      } : {
        trigger: section, start: "top top", end: () => "+=" + (section.offsetHeight - section.firstElementChild!.clientHeight),
        onUpdate: paint, onRefresh: paint,
        snap: {
          snapTo(value) {
            const step = 1 / editions.length;
            const nearest = Math.min(1 - step / 2, Math.max(step / 2, Math.round((value - step / 2) / step) * step + step / 2));
            return Math.abs(nearest - value) <= step * .08 ? nearest : value;
          },
          inertia: false, delay: .18, duration: { min: .12, max: .27 }, ease: "power1.out",
        },
      });
      paint(trigger);
    }
    connect();
    media.addEventListener("change", connect);
    return () => { relinquish(); trigger?.kill(); media.removeEventListener("change", connect); };
  }, [mobile, mobileIndex, reduced]);

  function advance(amount: number) {
    const next = change(current.current, amount);
    overridden.current = true;
    cancelCaption.current?.();
    choose(next);
    control.current?.setImage(next, {
      priority: motionPriority.interaction,
      onSettle: () => {
        if (!reduced && label.current && current.current === next) {
          cancelCaption.current = scrambleText(label.current, tba(editions[next].title).toUpperCase(), motionPriority.scroll);
        }
      },
    });
  }

  const edition = editions[index];
  const status = tba(photos[index] ? edition.title : undefined);
  return <figure ref={figure} className={`${styles.plate} ${mobile ? styles.mobilePlate : styles.desktopPlate}`}>
    <div ref={plate} className={styles.plateSurface} data-about-plate={mobile ? "mobile" : "desktop"}
      data-cursor="media" data-cursor-label={siteCopy.resolve}
      onTouchStart={event => { start.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }}
      onTouchCancel={() => { start.current = null; }}
      onTouchEnd={event => {
        const initial = start.current;
        start.current = null;
        if (!initial || reduced) return;
        const touch = event.changedTouches[0];
        const dx = touch.clientX - initial.x;
        if (Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(touch.clientY - initial.y)) advance(dx < 0 ? 1 : -1);
      }}>
      <DustImage photos={photos} index={mobileIndex ?? 0} control={control} aspect={1.25} crossfade />
      {status === "TBA" && <span data-plate-pending data-tba>{status}</span>}
    </div>
    <figcaption className={styles.plateCaption}>
      <span className={styles.plateEdition}>
        <span>{edition.year} / </span><span ref={label} aria-hidden="true">{tba(edition.title).toUpperCase()}</span>
        <span className={styles.sr}>{tba(edition.title)}</span>
      </span>
      <span className={styles.plateCount}>{ordinal(index + 1)} / {ordinal(editions.length)}</span>
    </figcaption>
    {reduced && <div className={styles.plateButtons}>
      <button type="button" onClick={() => advance(-1)}>{siteCopy.platePrevious}</button>
      <button type="button" onClick={() => advance(1)}>{siteCopy.plateNext}</button>
    </div>}
  </figure>;
}

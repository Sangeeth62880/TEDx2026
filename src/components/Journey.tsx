"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { content, siteCopy, TODO, type Edition } from "@/content/content";
import { getQuality } from "@/lib/performance";
import { documentBox } from "@/lib/documentBox";
import { clampUnit } from "@/lib/baseline";
import { ANOMALY_X } from "@/lib/anomalyX";
import { claimAnomaly, motionPriority } from "@/lib/motion";
import { getScrollSnapshot, nextFrame } from "@/lib/scroll";
import { createTimecode } from "@/lib/timecode";
import type { journeySmear } from "@/gl/JourneySmear";
import { ArchivePhoto, ContactSheet } from "./ArchiveMedia";
import styles from "./journey.module.css";

// Cards, ruler ticks, playhead and pin length all derive from this one list.
const editions = [...content.editions].sort((a, b) => a.year - b.year);
const last = editions.length - 1;
const span = Math.max(1, last);
const timecode = createTimecode(editions);
const nameOf = (edition: Edition) => edition.name || edition.title;

// Server only, so the gap is reported by the build and the dev terminal.
if (typeof window === "undefined") for (const edition of editions) {
  if (!edition.photos.length) console.warn(`[journey] ${edition.year} has no photo in content.ts.`);
  if (!nameOf(edition)) console.warn(`[journey] ${edition.year} has no title in content.ts.`);
}

export function Journey() {
  const section = useRef<HTMLElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const output = useRef<HTMLOutputElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const transport = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const trigger = useRef<ScrollTrigger | null>(null);
  const focused = useRef<HTMLButtonElement | null>(null);
  const inSheet = useRef(false);
  const [sheet,setSheet] = useState<{ edition: Edition; rect: DOMRect } | null>(null);

  useEffect(() => {
    const root = section.current!, track = strip.current!;
    const frames = Array.from(track.children) as HTMLElement[];
    const media = gsap.matchMedia();
    let renderer: Awaited<ReturnType<typeof journeySmear>>;
    let pending: number | undefined;
    let idle = false;
    let disposed = false;
    let entered = false;
    let images = Array.from(track.querySelectorAll<HTMLImageElement>("[data-archive-photo] img"));
    /** Each photograph with its smear layer and its place in the strip, so a frame reads no layout. */
    let tiles: { image: HTMLImageElement; canvas: HTMLCanvasElement; left: number; top: number; width: number; height: number }[] = [];
    const measureTiles = () => {
      const strip = track.getBoundingClientRect(), frame = root.getBoundingClientRect();
      tiles = images.flatMap(image => {
        const canvas = image.closest("[data-archive-photo]")?.querySelector<HTMLCanvasElement>("[data-archive-smear]");
        if (!canvas) return [];
        const rect = image.getBoundingClientRect();
        return [{ image, canvas, left: rect.left - strip.left, top: rect.top - frame.top, width: rect.width, height: rect.height }];
      });
    };
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const photoChanges = new MutationObserver(records => {
      if (records.some(record => record.target instanceof Element && record.target.closest("[data-archive-photo]"))) {
        images = Array.from(track.querySelectorAll<HTMLImageElement>("[data-archive-photo] img"));
        measureTiles();
        void schedulePhotos().catch(() => { /* The DOM photograph remains visible. */ });
      }
    });
    photoChanges.observe(track, { childList: true, subtree: true, attributes: true, attributeFilter: ["src", "srcset"] });
    const dock = root.querySelector("#ruler-dock")!;
    const frameBoxes = frames.map(frame => documentBox(frame));
    async function schedulePhotos() {
      if (!entered || !images.length || !getQuality().sections) return;
      const batch = images;
      const { journeySmear } = await import("@/gl/JourneySmear");
      if (disposed) return;
      const smear = await journeySmear();
      await Promise.all(batch.map(image => {
        image.loading = "eager";
        return image.decode().catch(() => {});
      }));
      if (!smear || disposed || batch !== images || pending !== undefined) return;
      const sent = new Set<string>();
      const queue = () => {
        idle = typeof requestIdleCallback === "function";
        pending = idle ? requestIdleCallback(upload, { timeout: 500 }) : window.setTimeout(upload, 0);
      };
      const upload = () => {
        pending = undefined;
        if (disposed || !getQuality().sections) return;
        // One photograph per idle moment: each upload decodes its image.
        renderer = smear;
        const next = images.find(image => !sent.has(image.currentSrc || image.src));
        if (next) {
          sent.add(next.currentSrc || next.src);
          smear.prepare(next);
          queue();
        } else smear.keep(images);
      };
      queue();
    }
    const preload = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || !matchMedia("(min-width: 48rem) and (prefers-reduced-motion: no-preference)").matches) return;
      entered = true;
      void schedulePhotos().catch(() => { /* The DOM photograph remains visible. */ });
    }, { rootMargin: "100% 0px" });
    preload.observe(root);
    media.add({ desktop:"(min-width: 48rem) and (prefers-reduced-motion: no-preference)", all:"all" }, context => {
      const pinned = Boolean(context.conditions?.desktop);
      const transport = { progress: 0 };
      const animation = pinned ? gsap.to(transport, { progress: 1, ease: "none" }).pause() : undefined;
      const rootBox = documentBox(root);
      let step = 0;
      let height = root.clientHeight, dockWidth = dock.clientWidth, top = 0;
      let lastPosition = NaN, lastCode = -Infinity, stripLeft = 0, shownCode = output.current!.value;
      const measure = (self: ScrollTrigger) => {
        lastPosition = NaN;
        rootBox.measure();
        // Each year moves the strip by an equal share, so the last card stops against the right edge.
        step = Math.max(0, track.scrollWidth - track.parentElement!.clientWidth) / span;
        height = root.clientHeight;
        dockWidth = dock.clientWidth;
        top = self.start;
        if (!pinned) frameBoxes.forEach(box => box.measure());
        stripLeft = track.parentElement!.getBoundingClientRect().left;
        measureTiles();
      };
      const timeline = ScrollTrigger.create({
        animation,
        trigger: root, pin:pinned, scrub:pinned, start:"top top",
        end:pinned ? () => "+="+innerHeight*last/2 : "bottom top",
        invalidateOnRefresh:true, onRefresh: measure, fastScrollEnd: true, anticipatePin: pinned ? 1 : 0,
      });
      trigger.current = pinned ? timeline : null;
      let release: (() => void) | undefined;
      const settle = () => { release?.(); release = undefined; };
      const tick = (time = 0) => {
        const y = scrollY;
        const offset = pinned ? Math.max(top - y, Math.min(0, timeline.end - y)) : rootBox.read(y).top;
        const bounds = { top: offset, bottom: offset + height, height };
        if (bounds.top >= innerHeight || bounds.bottom <= 0 || document.hidden) {
          settle();
          return;
        }
        let position = pinned ? Math.min(last, transport.progress * last) : timeline.progress * last;
        position = Math.round(position * 100000) / 100000;
        // Scroll positions round to whole pixels, so a tick is exact only to about one.
        if (pinned && Math.abs(position - Math.round(position)) * innerHeight < 2.5) position = Math.round(position);
        if (!pinned) {
          const probe = innerHeight*.45;
          const idx = Math.max(0,frameBoxes.findLastIndex(box => box.read(y).top <= probe));
          const r = frameBoxes[idx].read(y);
          position = Math.min(last,idx+clampUnit((probe-r.top)/r.height));
          root.style.setProperty("--bar-y",Math.max(0,Math.min(bounds.height,probe-bounds.top))+"px");
        }
        const current = Math.floor(position);
        const year = String(editions[current].year);
        const speed = inSheet.current || still.matches ? 0 : clampUnit(Math.abs(getScrollSnapshot().velocity)*.00045);
        const effect = speed >= .006;
        if (effect && !release) release = claimAnomaly(motionPriority.scroll, settle);
        if (!effect) settle();
        const intensity = release ? speed : 0;
        if (position !== lastPosition) {
          if (pinned) track.style.transform = `translate3d(${-position * step}px,0,0)`;
          head.current!.style.transform = `translate3d(${position / span * dockWidth}px,0,0)`;
          lastPosition = position;
        }
        const code = timecode(position);
        if (shownCode !== code && (time - lastCode >= 1 / 12 || root.dataset.year !== year)) {
          output.current!.value = shownCode = code;
          lastCode = time;
        }
        if (root.dataset.year !== year) root.dataset.year = year;
        const smearing = intensity >= .006 && getQuality().sections;
        for (const tile of tiles) {
          const { image, canvas } = tile;
          const left = stripLeft + tile.left - (pinned ? position * step : 0), top = offset + tile.top;
          if (!smearing || left + tile.width < 0 || left > innerWidth || top + tile.height < 0 || top > innerHeight) {
            if (!canvas.hidden) canvas.hidden = true;
            continue;
          }
          const width = Math.min(720, Math.round(tile.width));
          renderer?.draw(image, canvas, intensity, width, tile.width ? Math.round(width * tile.height / tile.width) : 0);
        }
      };
      gsap.ticker.add(tick);
      measure(timeline);
      tick();
      return () => {
        gsap.ticker.remove(tick);
        settle();
        timeline.kill();
        animation?.kill();
        track.style.transform = "";
        trigger.current = null;
      };
    });
    // The timeline bar forms on its own clock once it is fully in view (CSS keyed to data-formed): hairline and ticks
    // left to right, then the playhead drops in and its flag pulses once. It unforms only when the bar falls back
    // below the window, so it is never seen drawn before it arrives.
    const bar = transport.current!, flag = output.current!;
    let pulse: gsap.core.Timeline | undefined;
    let pulseAt: ReturnType<typeof setTimeout> | undefined;
    const arrive = () => {
      const { scale, ms } = ANOMALY_X.pulse, half = ms / 2000;
      // The playhead's own transform belongs to the scrub, so the bar pulses the playhead's label.
      pulse?.kill();
      pulse = gsap.timeline({ onComplete: () => { gsap.set(flag, { clearProps: "transform,boxShadow" }); } })
        .to(flag, { scale, boxShadow: "0 0 28px rgba(224, 45, 45, .35)", duration: half, ease: "power2.out", transformOrigin: "0% 100%" })
        .to(flag, { scale: 1, boxShadow: "0 0 0px rgba(224, 45, 45, 0)", duration: half, ease: "power2.in" });
    };
    const forming = new IntersectionObserver(([entry]) => {
      const formed = bar.hasAttribute("data-formed");
      if (!formed && entry.intersectionRatio >= .9) {
        bar.toggleAttribute("data-formed", true);
        if (!still.matches) pulseAt = setTimeout(arrive, ANOMALY_X.pulse.pulseAt);
      } else if (formed && !entry.isIntersecting && entry.boundingClientRect.top > 0) {
        clearTimeout(pulseAt);
        pulse?.kill();
        gsap.set(flag, { clearProps: "transform,boxShadow" });
        bar.removeAttribute("data-formed");
      }
    }, { threshold: [0, .9] });
    forming.observe(bar);
    return () => {
      forming.disconnect();
      clearTimeout(pulseAt);
      bar.removeAttribute("data-formed");
      pulse?.kill();
      disposed = true;
      if (pending !== undefined) {
        if (idle) cancelIdleCallback(pending);
        else clearTimeout(pending);
      }
      preload.disconnect();
      photoChanges.disconnect();
      media.revert();
    };
  },[]);
  function open(edition: Edition, button: HTMLButtonElement) {
    opener.current = button;
    const rect = button.getBoundingClientRect();
    inSheet.current = true;
    setSheet({ edition, rect });
  }
  return <section id="journey" ref={section} className={styles.archive} aria-labelledby="journey-heading"
    data-hud-index="03" data-hud-name={siteCopy.archiveName} tabIndex={-1}>
    <h2 id="journey-heading" className="label">{siteCopy.archive}</h2>
    <div className={styles.window} data-journey-window><div className={styles.strip} data-strip ref={strip}>
      {editions.map((edition,i) => {
        const { year } = edition, name = nameOf(edition);
        return <article key={year} className={styles.frame} data-frame={year}>
          <div className={styles.year}>{year}</div>
          <div className={styles.images}>
            <ArchivePhoto photo={edition.photos[0]} date={edition.date} />
          </div>
          <div className={styles.caption}>{name && <h3 className="display">{name}</h3>}
            {edition.theme && edition.theme !== TODO && <p>{edition.theme}</p>}
          </div>
          <button className={styles.hit} aria-label={[siteCopy.view,year,name].filter(Boolean).join(" ")}
            onFocus={e => {
              const t=trigger.current;
              // Returning to the window focuses the same card again. Leave the page where it is.
              if (focused.current === e.currentTarget) return;
              focused.current = e.currentTarget;
              if (t && e.currentTarget.matches(":focus-visible") && e.currentTarget !== opener.current)
                window.scrollTo(0,t.start+(t.end-t.start)*i/span);
            }}
            onBlur={e => { if (document.activeElement !== e.currentTarget) focused.current = null; }}
            onClick={e => open(edition,e.currentTarget)} />
        </article>;
      })}
    </div></div>
    <div ref={transport} className={styles.transport} data-journey-transport>
      <div id="ruler-dock" className={styles.dock}>
        {editions.map(({ year },i) => <div key={year} className={styles.tick} style={{left:i/span*100+"%", "--tick-width": 100/span+"%", "--at": i/span} as CSSProperties}>
          <span>{year}</span>{i<last && <i />}</div>)}
        <div className={styles.head} ref={head} data-journey-head><output ref={output}>{timecode(0)}</output></div>
      </div>
    </div>
    <div className={styles.mobileHead} aria-hidden="true" />
    {sheet && <ContactSheet edition={sheet.edition} origin={sheet.rect} close={() => { inSheet.current = false; setSheet(null); nextFrame(() => { opener.current?.focus({preventScroll:true}); opener.current = null; }); }} />}
  </section>;
}

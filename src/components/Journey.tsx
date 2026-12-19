"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { content, siteCopy, TODO, type Edition } from "@/content/content";
import { getQuality } from "@/lib/performance";
import { documentBox } from "@/lib/documentBox";
import { clampUnit } from "@/lib/baseline";
import { ANOMALY_X, JOURNEY_BAR_MEDIA } from "@/lib/anomalyX";
import { claimAnomaly, motionPriority } from "@/lib/motion";
import { getScrollSnapshot, nextFrame } from "@/lib/scroll";
import { speakersSection } from "@/data/speakers";
import type { createJourneySmear } from "@/gl/JourneySmear";
import { ArchivePhoto, ContactSheet } from "./ArchiveMedia";
import styles from "./journey.module.css";

// Cards, ruler ticks, playhead and pin length all derive from this one list.
const editions = [...content.editions].sort((a, b) => a.year - b.year);
const last = editions.length - 1;
const span = Math.max(1, last);
/** Extra pin after the last card, in steps of half a viewport. The playhead leaves for the Speakers section during it. */
const handoff = speakersSection.intro.vh * speakersSection.intro.detach / 50;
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
  const opener = useRef<HTMLButtonElement>(null);
  const trigger = useRef<ScrollTrigger | null>(null);
  const focused = useRef<HTMLButtonElement | null>(null);
  const [sheet,setSheet] = useState<{ edition: Edition; rect: DOMRect } | null>(null);

  useEffect(() => {
    const root = section.current!, track = strip.current!;
    const frames = Array.from(track.children) as HTMLElement[];
    const media = gsap.matchMedia();
    let renderer: ReturnType<typeof createJourneySmear>;
    let pending: number | undefined;
    let resumeUpload: (() => void) | undefined;
    let idle = false;
    let disposed = false;
    let entered = false;
    let images = Array.from(track.querySelectorAll<HTMLImageElement>("[data-archive-photo] img"));
    const photoChanges = new MutationObserver(records => {
      if (records.some(record => record.target instanceof Element && record.target.closest("[data-archive-photo]"))) {
        images = Array.from(track.querySelectorAll<HTMLImageElement>("[data-archive-photo] img"));
        void schedulePhotos().catch(() => { /* The DOM photograph remains visible. */ });
      }
    });
    photoChanges.observe(track, { childList: true, subtree: true, attributes: true, attributeFilter: ["src", "srcset"] });
    const dock = root.querySelector("#ruler-dock")!;
    const frameBoxes = frames.map(frame => documentBox(frame));
    async function schedulePhotos() {
      if (!entered || !images.length || !getQuality().sections) return;
      const batch = images;
      const { createJourneySmear } = await import("@/gl/JourneySmear");
      await Promise.all(batch.map(image => {
        image.loading = "eager";
        return image.decode().catch(() => {});
      }));
      if (disposed || batch !== images || pending !== undefined || resumeUpload) return;
      const queue = () => {
        idle = typeof requestIdleCallback === "function";
        pending = idle ? requestIdleCallback(upload, { timeout: 500 }) : window.setTimeout(upload, 0);
      };
      const upload = () => {
        pending = undefined;
        if (disposed || !getQuality().sections) return;
        if (document.documentElement.hasAttribute("data-ticket-lock")) {
          const resume = () => {
            window.removeEventListener("route:revealed", resume);
            window.removeEventListener("route:cancelled", resume);
            resumeUpload = undefined;
            queue();
          };
          resumeUpload = resume;
          window.addEventListener("route:revealed", resume);
          window.addEventListener("route:cancelled", resume);
          return;
        }
        renderer ??= createJourneySmear();
        images.forEach(image => renderer?.prepare(image));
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
      let frameWidth = frames[0].offsetWidth;
      let height = root.clientHeight, dockWidth = dock.clientWidth, top = 0;
      let lastPosition = NaN, lastCode = -Infinity;
      const measure = (self: ScrollTrigger) => {
        lastPosition = NaN;
        rootBox.measure();
        frameWidth = frames[0].offsetWidth;
        height = root.clientHeight;
        dockWidth = dock.clientWidth;
        top = self.start;
        if (!pinned) frameBoxes.forEach(box => box.measure());
      };
      const timeline = ScrollTrigger.create({
        animation,
        trigger: root, pin:pinned, scrub:pinned, start:"top top",
        end:pinned ? () => "+="+innerHeight*(last+handoff)/2 : "bottom top",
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
        const inSheet = Boolean(root.querySelector("dialog"));
        let position = pinned ? Math.min(last, transport.progress * (last + handoff)) : timeline.progress * last;
        position = Math.round(position * 100000) / 100000;
        // The handoff makes the pin a fractional number of steps long, so a tick is exact only to about a pixel.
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
        const speed = inSheet || matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : clampUnit(Math.abs(getScrollSnapshot().velocity)*.00045);
        const effect = speed >= .006;
        if (effect && !release) release = claimAnomaly(motionPriority.scroll, settle);
        if (!effect) settle();
        const intensity = release ? speed : 0;
        if (position !== lastPosition) {
          if (pinned) track.style.transform = `translate3d(${-position * frameWidth}px,0,0)`;
          head.current!.style.transform = `translate3d(${position / span * dockWidth}px,0,0)`;
          lastPosition = position;
        }
        const code = year + ":" + String(Math.floor((position-current)*24)).padStart(2,"0");
        if (output.current!.value !== code && (time - lastCode >= 1 / 12 || root.dataset.year !== year)) {
          output.current!.value = code;
          lastCode = time;
        }
        if (root.dataset.year !== year) root.dataset.year = year;
        for (const img of images) {
          const canvas = img.closest("[data-archive-photo]")?.querySelector<HTMLCanvasElement>("[data-archive-smear]");
          if (!canvas) continue;
          if (!getQuality().sections || intensity < .006) {
            canvas.hidden = true;
            continue;
          }
          const rect = img.getBoundingClientRect();
          if (rect.right < 0 || rect.left > innerWidth || rect.bottom < 0 || rect.top > innerHeight) { canvas.hidden = true; continue; }
          const width = Math.min(720, Math.round(rect.width));
          const height = rect.width ? Math.round(width * rect.height / rect.width) : 0;
          renderer?.draw(img, canvas, intensity, width, height);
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
    // The About X's dust settles into the timeline bar (the first year on mobile): one pulse with a brief red glow.
    const node = root.querySelector<HTMLElement>("[data-journey-node]");
    let pulse: gsap.core.Timeline | undefined;
    const arrive = () => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const { scale, ms } = ANOMALY_X.pulse, half = ms / 2000;
      const bar = matchMedia(JOURNEY_BAR_MEDIA).matches;
      // The playhead's own transform belongs to the scrub, so the bar pulses the playhead's label.
      const target = bar ? output.current : node;
      if (!target) return;
      const glow = bar ? "boxShadow" : "textShadow";
      pulse?.kill();
      pulse = gsap.timeline({ onComplete: () => { gsap.set(target, { clearProps: `transform,${glow}` }); } })
        .to(target, { scale, [glow]: "0 0 28px rgba(224, 45, 45, .35)", duration: half, ease: "power2.out", transformOrigin: "0% 100%" })
        .to(target, { scale: 1, [glow]: "0 0 0px rgba(224, 45, 45, 0)", duration: half, ease: "power2.in" });
    };
    window.addEventListener("journey:node-pulse", arrive);
    return () => {
      window.removeEventListener("journey:node-pulse", arrive);
      pulse?.kill();
      disposed = true;
      if (resumeUpload) {
        window.removeEventListener("route:revealed", resumeUpload);
        window.removeEventListener("route:cancelled", resumeUpload);
      }
      if (pending !== undefined) {
        if (idle) cancelIdleCallback(pending);
        else clearTimeout(pending);
      }
      preload.disconnect();
      photoChanges.disconnect();
      media.revert();
      renderer?.dispose();
    };
  },[]);
  function open(edition: Edition, button: HTMLButtonElement) {
    opener.current = button;
    const rect = button.getBoundingClientRect();
    setSheet({ edition, rect });
  }
  return <section id="journey" ref={section} className={styles.archive} aria-labelledby="journey-heading"
    data-hud-index="03" data-hud-name={siteCopy.archiveName} tabIndex={-1}>
    <h2 id="journey-heading" className="label">{siteCopy.archive}</h2>
    <div className={styles.window} data-journey-window><div className={styles.strip} data-strip ref={strip}>
      {editions.map((edition,i) => {
        const { year } = edition, name = nameOf(edition);
        return <article key={year} className={styles.frame} data-frame={year}
          data-cursor="media" data-cursor-label={siteCopy.view}>
          <div className={styles.year}>{i === 0 ? <span className={styles.node} data-journey-node>{year}</span> : year}</div>
          <div className={styles.images}>
            <ArchivePhoto photo={edition.photos[0]} date={edition.date} />
          </div>
          <div className={styles.caption}>{name && <h3 className="display">{name}</h3>}
            {edition.theme && edition.theme !== TODO && <p>{edition.theme}</p>}
          </div>
          <button className={styles.hit} aria-label={[siteCopy.view,year,name].filter(Boolean).join(" ")}
            data-cursor="media" data-cursor-label={siteCopy.view}
            onFocus={e => {
              const t=trigger.current;
              // Returning to the window focuses the same card again. Leave the page where it is.
              if (focused.current === e.currentTarget) return;
              focused.current = e.currentTarget;
              if (t && e.currentTarget.matches(":focus-visible") && e.currentTarget !== opener.current)
                window.scrollTo(0,t.start+(t.end-t.start)*i/(last+handoff));
            }}
            onBlur={e => { if (document.activeElement !== e.currentTarget) focused.current = null; }}
            onClick={e => open(edition,e.currentTarget)} />
        </article>;
      })}
    </div></div>
    <div className={styles.transport} data-journey-transport>
      <div id="ruler-dock" className={styles.dock}>
        {editions.map(({ year },i) => <div key={year} className={styles.tick} style={{left:i/span*100+"%", "--tick-width": 100/span+"%"} as CSSProperties}>
          <span>{year}</span>{i<last && <i />}</div>)}
        <div className={styles.head} ref={head} data-journey-head><output ref={output}>{editions[0].year}:00</output></div>
      </div>
    </div>
    <div className={styles.mobileHead} aria-hidden="true" />
    {sheet && <ContactSheet edition={sheet.edition} origin={sheet.rect} close={() => { setSheet(null); nextFrame(() => { opener.current?.focus({preventScroll:true}); opener.current = null; }); }} />}
  </section>;
}

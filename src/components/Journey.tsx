"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { content, siteCopy, tba, type Edition } from "@/content/content";
import { getQuality } from "@/lib/performance";
import { documentBox } from "@/lib/documentBox";
import { clampUnit } from "@/lib/baseline";
import { ANOMALY_X, JOURNEY_BAR_MEDIA } from "@/lib/anomalyX";
import { claimAnomaly, motionPriority } from "@/lib/motion";
import { getScrollSnapshot, nextFrame } from "@/lib/scroll";
import type { createJourneySmear } from "@/gl/JourneySmear";
import { TextLink } from "./global/Links";
import { ArchivePhoto, ContactSheet, Noise } from "./ArchiveMedia";
import styles from "./journey.module.css";

const firstYear = Math.min(...content.editions.map(edition => edition.year));
const latestYear = Math.max(...content.editions.map(edition => edition.year));
const archiveYears = Array.from({ length: latestYear - firstYear + 1 }, (_, index) => firstYear + index);
const years = [...archiveYears.map(String), tba(String(content.event.year))];
const last = years.length - 1;
const editions = archiveYears.map(year => content.editions.find(edition => edition.year === year));
function puff(x: number,y: number,count: number) {
  window.dispatchEvent(new CustomEvent("dust:burst",{detail:{x,y,count}}));
}

export function Journey() {
  const section = useRef<HTMLElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const output = useRef<HTMLOutputElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const trigger = useRef<ScrollTrigger | null>(null);
  const [active,setActive] = useState(-1);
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
      const measure = (self: ScrollTrigger) => {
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
        end:pinned ? () => "+="+innerHeight*4 : "bottom top",
        invalidateOnRefresh:true, onRefresh: measure, fastScrollEnd: true, anticipatePin: pinned ? 1 : 0,
      });
      trigger.current = pinned ? timeline : null;
      let previous = -1, held = 0, until = 0, shown = -1, lastPosition = NaN, lastCode = -Infinity;
      let release: (() => void) | undefined;
      const settle = () => { release?.(); release = undefined; };
      const tick = (time = 0) => {
        const y = scrollY;
        const offset = pinned ? Math.max(top - y, Math.min(0, timeline.end - y)) : rootBox.read(y).top;
        const bounds = { top: offset, bottom: offset + height, height };
        if (bounds.top >= innerHeight || bounds.bottom <= 0 || document.hidden) {
          if (shown !== -1) { shown = -1; setActive(-1); }
          settle();
          previous = -1;
          return;
        }
        const inSheet = Boolean(root.querySelector("dialog"));
        let position = (pinned ? transport.progress : timeline.progress) * last;
        position = Math.round(position * 100000) / 100000;
        if (!pinned) {
          const probe = innerHeight*.45;
          const idx = Math.max(0,frameBoxes.findLastIndex(box => box.read(y).top <= probe));
          const r = frameBoxes[idx].read(y);
          position = Math.min(last,idx+clampUnit((probe-r.top)/r.height));
          root.style.setProperty("--bar-y",Math.max(0,Math.min(bounds.height,probe-bounds.top))+"px");
        }
        const index = Math.floor(position);
        if (pinned && previous !== -1 && previous !== index && !inSheet) {
          const direction = Math.sign(index-previous);
          for (let i=previous+direction; direction*(i-index)<=0; i+=direction) {
            if (i === last || editions[i]) continue;
            held = i;
            until = performance.now()+300;
            const ruler = dock.getBoundingClientRect();
            puff(ruler.left+ruler.width*i/last,ruler.top+ruler.height/2,20);
            break;
          }
        }
        previous = index;
        const holding = performance.now()<until;
        if (holding) position = held;
        const current = Math.floor(position);
        const speed = holding || inSheet || matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : clampUnit(Math.abs(getScrollSnapshot().velocity)*.00045);
        const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
        const effect = !reduced && !inSheet && (holding || speed >= .006 || !editions[current]);
        if (effect && !release) release = claimAnomaly(motionPriority.scroll, settle);
        if (!effect) settle();
        const intensity = release ? speed : 0;
        if (position !== lastPosition) {
          if (pinned) track.style.transform = `translate3d(${-position * frameWidth}px,0,0)`;
          head.current!.style.transform = `translate3d(${position / last * dockWidth}px,0,0)`;
          lastPosition = position;
        }
        const code = current === last ? years[last] : years[current] + ":" + String(Math.floor((position-current)*24)).padStart(2,"0");
        if (output.current!.value !== code && (time - lastCode >= 1 / 12 || root.dataset.year !== String(years[current]))) {
          output.current!.value = code;
          lastCode = time;
        }
        const animated = release && !holding && speed < .006 ? current : -1;
        if (shown !== animated) { shown = animated; setActive(animated); }
        if (root.dataset.year !== String(years[current])) root.dataset.year = String(years[current]);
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
    <div className={styles.window}><div className={styles.strip} data-strip ref={strip}>
      {years.map((year,i) => {
        const edition = editions[i], final = i===last;
        const name = final ? content.event.title : edition?.name ?? siteCopy.gap;
        return <article key={year} className={styles.frame} data-frame={year} data-gap={(!edition && !final) || undefined}
          data-cursor="media" data-cursor-label={siteCopy.view}>
          <div className={styles.year}>{i === 0 ? <span className={styles.node} data-journey-node>{year}</span> : year}</div>
          <div className={styles.images} data-archive-terminal={final || undefined}>
            {!edition || final ? <Noise active={active===i} final={final} /> :
              edition.photos.length ? <ArchivePhoto photo={edition.photos[0]} /> :
                <ArchivePhoto date={edition.date} />}
          </div>
          <div className={styles.caption}><h3 className="display">{name}</h3>
            {(edition || final) && <p data-tba={tba(final ? content.event.date : edition?.theme) === "TBA" || undefined}>{tba(final ? content.event.date : edition?.theme)}</p>}
            {final && <TextLink href="/tickets" clientRoute>{siteCopy.navigation.tickets}</TextLink>}
          </div>
          {edition && <button className={styles.hit} aria-label={siteCopy.view+" "+year+" "+name}
            data-cursor="media" data-cursor-label={siteCopy.view}
            onFocus={e => {
              const t=trigger.current;
              if (t && e.currentTarget.matches(":focus-visible") && e.currentTarget !== opener.current)
                window.scrollTo(0,t.start+(t.end-t.start)*i/last);
            }}
            onClick={e => open(edition,e.currentTarget)} />}
        </article>;
      })}
    </div></div>
    <div className={styles.transport}>
      <div id="ruler-dock" className={styles.dock}>
        {years.map((year,i) => <div key={year} className={styles.tick} style={{left:i/last*100+"%", "--tick-width": 100/last+"%"} as CSSProperties}>
          <span>{year}</span>{i<last && <i />}</div>)}
        <div className={styles.head} ref={head}><output ref={output}>{years[0]}:00</output></div>
      </div>
    </div>
    <div className={styles.mobileHead} aria-hidden="true" />
    {sheet && <ContactSheet edition={sheet.edition} origin={sheet.rect} close={() => { setSheet(null); nextFrame(() => { opener.current?.focus({preventScroll:true}); opener.current = null; }); }} />}
  </section>;
}

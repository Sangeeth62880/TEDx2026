"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { content, siteCopy, TODO, type Edition } from "@/content/content";
import { clampUnit } from "@/lib/baseline";
import { claimAnomaly, motionPriority } from "@/lib/motion";
import { getScrollSnapshot } from "@/lib/scroll";
import type { createJourneySmear } from "@/gl/JourneySmear";
import { TextLink } from "./global/Links";
import { ArchivePhoto, ContactSheet, Noise } from "./ArchiveMedia";
import styles from "./journey.module.css";

const years = Array.from({length:8},(_,i) => 2019+i);
const last = years.length-1;
const editions = years.map(year => content.editions.find(edition => edition.year === year));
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
  const [sheet,setSheet] = useState<Edition | null>(null);

  useEffect(() => {
    const root = section.current!, track = strip.current!;
    const frames = Array.from(track.children) as HTMLElement[];
    const media = gsap.matchMedia();
    let renderer: ReturnType<typeof createJourneySmear>;
    let attempted = false;
    let disposed = false;
    let factory: typeof createJourneySmear | undefined;
    const preload = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || !matchMedia("(min-width: 48rem) and (prefers-reduced-motion: no-preference)").matches) return;
      preload.disconnect();
      void import("@/gl/JourneySmear").then(module => {
        if (!disposed) factory = module.createJourneySmear;
      }).catch(() => { /* The DOM photograph remains visible. */ });
    }, { rootMargin: "30% 0px" });
    preload.observe(root);
    media.add({ desktop:"(min-width: 48rem) and (prefers-reduced-motion: no-preference)", all:"all" }, context => {
      const pinned = Boolean(context.conditions?.desktop);
      const transport = { progress: 0 };
      const animation = pinned ? gsap.to(transport, { progress: 1, ease: "none" }).pause() : undefined;
      const timeline = ScrollTrigger.create({
        animation,
        trigger: root, pin:pinned, scrub:pinned, start:"top top",
        end:pinned ? () => "+="+innerHeight*4 : "bottom top",
        invalidateOnRefresh:true,
      });
      trigger.current = pinned ? timeline : null;
      let previous = -1, held = 0, until = 0, shown = -1;
      let release: (() => void) | undefined;
      const settle = () => { release?.(); release = undefined; };
      const tick = () => {
        const bounds = root.getBoundingClientRect();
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
          const idx = Math.max(0,frames.findLastIndex(frame => frame.getBoundingClientRect().top <= probe));
          const r = frames[idx].getBoundingClientRect();
          position = Math.min(last,idx+clampUnit((probe-r.top)/r.height));
          root.style.setProperty("--bar-y",Math.max(0,Math.min(bounds.height,probe-bounds.top))+"px");
        }
        const index = Math.floor(position);
        if (pinned && previous !== -1 && previous !== index && !inSheet) {
          const direction = Math.sign(index-previous);
          for (let i=previous+direction; direction*(i-index)<=0; i+=direction) {
            if (editions[i]) continue;
            held = i;
            until = performance.now()+300;
            const dock = root.querySelector("#ruler-dock")!.getBoundingClientRect();
            puff(dock.left+dock.width*i/last,dock.top+dock.height/2,20);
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
        if (pinned) track.style.transform = "translate3d("+(-position*frames[0].offsetWidth)+"px,0,0)";
        head.current!.style.left = (position/last*100)+"%";
        const code = years[current]+":"+String(Math.floor((position-current)*24)).padStart(2,"0");
        if (output.current!.value !== code) output.current!.value = code;
        const animated = release && !holding && speed < .006 ? current : -1;
        if (shown !== animated) { shown = animated; setActive(animated); }
        root.dataset.year = String(years[current]);
        for (const img of root.querySelectorAll<HTMLImageElement>("[data-strip] [data-archive-photo] img")) {
          const canvas = img.nextElementSibling as HTMLCanvasElement;
          const rect = img.getBoundingClientRect();
          if (intensity<.006 || rect.right<0 || rect.left>innerWidth || rect.bottom<0 || rect.top>innerHeight) {
            canvas.hidden = true;
            continue;
          }
          if (!attempted && factory) { attempted = true; renderer = factory(); }
          renderer?.draw(img,canvas,intensity);
        }
      };
      gsap.ticker.add(tick);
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
    return () => { disposed = true; preload.disconnect(); media.revert(); renderer?.dispose(); };
  },[]);
  function open(edition: Edition, button: HTMLButtonElement) {
    opener.current = button;
    const rect = button.getBoundingClientRect();
    puff(Math.min(innerWidth-1,rect.left+rect.width/2),rect.top+rect.height/2,60);
    setSheet(edition);
  }
  return <section id="journey" ref={section} className={styles.archive} aria-labelledby="journey-heading"
    data-hud-index="03" data-hud-name={siteCopy.archiveName} tabIndex={-1}>
    <h2 id="journey-heading" className="label">{siteCopy.archive}</h2>
    <div className={styles.window}><div className={styles.strip} data-strip ref={strip}>
      {years.map((year,i) => {
        const edition = editions[i], final = i===last;
        const name = final ? content.event.title : edition?.name ?? siteCopy.gap;
        return <article key={year} className={styles.frame} data-frame={year} data-gap={!edition || undefined}
          data-cursor="media" data-cursor-label={siteCopy.view}>
          <div className={styles.year}>{year}</div>
          <div className={styles.images} data-archive-terminal={final || undefined}>
            {!edition || final ? <Noise active={active===i} final={final} /> :
              (edition.photos.length ? edition.photos : [TODO]).slice(0,3).map((src,j) =>
                <ArchivePhoto key={j} src={src} alt={name+" · "+(j+1)} />)}
          </div>
          <div className={styles.caption}><h3 className="display">{name}</h3>
            {edition && <p>{final ? content.event.date : edition.theme || TODO}</p>}
            {final && <TextLink href="#tickets">{siteCopy.navigation.tickets}</TextLink>}
          </div>
          {edition && <button className={styles.hit} aria-label={siteCopy.view+" "+year+" "+name}
            data-cursor="media" data-cursor-label={siteCopy.view}
            onFocus={e => {
              const t=trigger.current;
              if (t && e.currentTarget.matches(":focus-visible") && e.currentTarget !== opener.current)
                window.scrollTo(0,t.start+(t.end-t.start)*i/last);
            }}
            onClick={e => open(final ? {...edition,name} : edition,e.currentTarget)} />}
        </article>;
      })}
    </div></div>
    <div className={styles.transport}>
      <div id="ruler-dock" className={styles.dock}>
        {years.map((year,i) => <div key={year} className={styles.tick} style={{left:i/last*100+"%"}}>
          <span>{year}</span>{i<last && <i />}</div>)}
        <div className={styles.head} ref={head}><output ref={output}>2019:00</output></div>
      </div>
    </div>
    <div className={styles.mobileHead} aria-hidden="true" />
    {sheet && <ContactSheet edition={sheet} close={() => { setSheet(null); requestAnimationFrame(() => { opener.current?.focus({preventScroll:true}); opener.current = null; }); }} />}
  </section>;
}

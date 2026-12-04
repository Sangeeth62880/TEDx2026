"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { siteCopy, TODO, tba, type Edition, type LocalPhoto } from "@/content/content";
import { cellPath, erodeCells } from "@/lib/erodeCells";
import { lockScroll, nextFrame } from "@/lib/scroll";
import { claimAnomaly, motionPriority, useReducedMotion } from "@/lib/motion";
import { DustImage } from "./DustImage";
import styles from "./journey.module.css";

const bayer = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];

export function Noise({ active, final }: { active: boolean; final: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const { width, height } = ctx.canvas;
    const pixels = ctx.createImageData(width,height);
    let seed = final ? 397 : 601;
    function paint() {
      if (document.hidden) return;
      for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
        seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
        const lit = (seed / 4294967296) * 12 > bayer[(y%4)*4+x%4] + 3;
        const i = (y*width+x)*4;
        pixels.data.set(lit ? (final ? [111,35,37,255] : [86,84,82,255]) : [21,19,23,255],i);
      }
      ctx!.putImageData(pixels,0,0);
    }
    paint();
    if (!active || reduced || final) return;
    const timer = window.setInterval(paint,1000/6);
    return () => clearInterval(timer);
  },[active,final,reduced]);
  return <canvas className={styles.noise} ref={ref} width={192} height={96} aria-hidden="true" aria-label={siteCopy.archiveTexture} />;
}

export function ArchivePhoto({ photo, date, sheet = false, active = true }: { photo?: LocalPhoto; date?: string; sheet?: boolean; active?: boolean }) {
  return <div className={styles.photo} data-archive-photo="">
    {photo ? <DustImage photo={photo} active={active} staged={sheet} className={styles.photoMedia} imageProps={{
      sizes: sheet ? "(max-width: 47.99rem) 100vw, 50vw" : "(max-width: 47.99rem) 100vw, 60vw",
    }} /> : <>
      {date && date !== TODO && <p className={styles.photoDate}>{date}</p>}
      <span className="label" data-tba>{tba()}</span>
    </>}
    {!sheet && <canvas hidden data-archive-smear aria-hidden="true" aria-label={siteCopy.archiveDisplay} />}
  </div>;
}

export function ContactSheet({ edition, origin, close }: { edition: Edition; origin: DOMRect; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const ready = useRef(false);
  const [photosReady, setPhotosReady] = useState(false);
  const paint = useRef<(target: 0 | 1) => void>(undefined);
  const reduced = useReducedMotion();
  const closeRef = useRef(close);
  useLayoutEffect(() => { closeRef.current = close; }, [close]);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    const panel = surface.current!;
    const unlock = lockScroll();
    dialog.showModal();
    return () => { dialog.close(); unlock(); panel.style.removeProperty("clip-path"); };
  }, []);

  useLayoutEffect(() => {
    const panel = surface.current!;
    const bounded = {
      left: Math.max(0, origin.left), right: Math.min(innerWidth, origin.right),
      top: Math.max(0, origin.top), bottom: Math.min(innerHeight, origin.bottom),
    };
    const cellSize = Math.max(10, Math.round(Math.sqrt(innerWidth * innerHeight / 4300)));
    const cells = reduced ? [] : erodeCells(innerWidth, innerHeight, 0, 0, cellSize, .8, .18, bounded);
    let progress = ready.current ? 1 : 0;
    let frame: (() => void) | undefined;
    let budget: number | undefined;
    let release: (() => void) | undefined;
    let target: 0 | 1 = 1;

    function finish() {
      clearTimeout(budget);
      frame?.();
      progress = target;
      release?.();
      release = undefined;
      if (!target) { closeRef.current(); return; }
      panel.style.removeProperty("clip-path");
      ready.current = true;
      panel.dataset.sheetReady = "";
      setPhotosReady(true);
    }

    paint.current = next => {
      clearTimeout(budget);
      frame?.();
      release?.();
      target = next;
      if (reduced) { finish(); return; }
      release = claimAnomaly(motionPriority.route, finish);
      if (!release) { finish(); return; }
      const start = performance.now();
      const from = progress;
      const duration = target ? 520 : 450;
      let painted = -1;
      function step(now: number) {
        const fraction = Math.min(1, (now - start) / duration);
        progress = from + (target - from) * fraction;
        if (fraction === 1) { finish(); return; }
        const notch = Math.round(progress * 24);
        if (notch !== painted) {
          painted = notch;
          panel.style.clipPath = cellPath(cells, delay => delay < notch / 24);
        }
        frame = nextFrame(step);
      }
      budget = window.setTimeout(finish, duration + 100);
      step(start);
    };

    if (!ready.current) paint.current(1);
    return () => { clearTimeout(budget); frame?.(); release?.(); paint.current = undefined; };
  }, [origin, reduced]);

  const requestClose = () => paint.current?.(0);
  return <dialog ref={ref} className={styles.sheet} data-lenis-prevent aria-labelledby="sheet-title"
    onCancel={event => {event.preventDefault(); requestClose();}}
    onKeyDown={event => { if (event.key === "Tab") { event.preventDefault(); ref.current?.querySelector("button")?.focus(); } }}>
    <div ref={surface} className={styles.sheetSurface}>
    <div className={styles.sheetBar}><span>{siteCopy.archive}</span><button autoFocus onClick={requestClose}>{siteCopy.close} ×</button></div>
    <h2 id="sheet-title" className="display"><small>{edition.year}</small>{edition.title}</h2>
    <div className={styles.sheetDetails}>
      {edition.date !== TODO && <p>{edition.date}{edition.time && <> · {edition.time}</>}</p>}
      {edition.venue !== TODO && <p>{edition.venue}</p>}
      {edition.description !== TODO && <p>{edition.description}</p>}
    </div>
    <div className={styles.masonry}>{edition.photos.length ? edition.photos.map(photo =>
      <ArchivePhoto sheet active={photosReady} key={photo.base} photo={photo} />) : <ArchivePhoto sheet />}</div>
    {edition.speakers.length > 0 && <section className={styles.archivedSpeakers} aria-label={siteCopy.navigation.speakers}>
      <h3 className="label">{siteCopy.navigation.speakers}</h3>
      {edition.speakers.map(speaker => <figure key={speaker.name}>
        {speaker.photo && <DustImage staged active={photosReady} photo={speaker.photo} imageProps={{ sizes: "(max-width: 47.99rem) 30vw, 12vw" }} />}
        <figcaption>
          <h4>{speaker.name}</h4>
          {speaker.role !== TODO && <p>{speaker.role}</p>}
          {speaker.org !== TODO && <p>{speaker.org}</p>}
          {speaker.talk !== TODO && <p>{speaker.talk}</p>}
          {speaker.bio !== TODO && <p>{speaker.bio}</p>}
        </figcaption>
      </figure>)}
    </section>}
    </div>
  </dialog>;
}

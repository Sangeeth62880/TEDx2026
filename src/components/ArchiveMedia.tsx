"use client";

import { useEffect, useRef, useState } from "react";
import { siteCopy, TODO, tba, type Edition, type LocalPhoto } from "@/content/content";
import { lockScroll } from "@/lib/scroll";
import { useReducedMotion } from "@/lib/motion";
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
    {photo ? <DustImage photo={photo} active={active} className={styles.photoMedia} imageProps={{
      sizes: sheet ? "(max-width: 47.99rem) 100vw, 50vw" : "(max-width: 47.99rem) 100vw, 60vw",
    }} /> : <>
      {date && date !== TODO && <p className={styles.photoDate}>{date}</p>}
      <span className="label" data-tba>{tba()}</span>
    </>}
    {!sheet && <canvas hidden data-archive-smear aria-hidden="true" aria-label={siteCopy.archiveDisplay} />}
  </div>;
}

export function ContactSheet({ edition, close }: { edition: Edition; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [leaving, setLeaving] = useState(false);
  const reduced = useReducedMotion();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function requestClose() {
    if (reduced || !ref.current?.querySelector("[data-dust-image]")) { close(); return; }
    if (timer.current !== undefined) return;
    setLeaving(true);
    timer.current = setTimeout(close, 450);
  }
  useEffect(() => {
    const dialog = ref.current!;
    const unlock = lockScroll();
    dialog.showModal();
    return () => { clearTimeout(timer.current); dialog.close(); unlock(); };
  },[]);
  return <dialog ref={ref} className={styles.sheet} data-lenis-prevent aria-labelledby="sheet-title"
    onCancel={event => {event.preventDefault(); requestClose();}}
    onKeyDown={event => { if (event.key === "Tab") { event.preventDefault(); ref.current?.querySelector("button")?.focus(); } }}>
    <div className={styles.sheetBar}><span>{siteCopy.archive}</span><button autoFocus onClick={requestClose}>{siteCopy.close} ×</button></div>
    <h2 id="sheet-title" className="display"><small>{edition.year}</small>{edition.title}</h2>
    <div className={styles.sheetDetails}>
      {edition.date !== TODO && <p>{edition.date}{edition.time && <> · {edition.time}</>}</p>}
      {edition.venue !== TODO && <p>{edition.venue}</p>}
      {edition.description !== TODO && <p>{edition.description}</p>}
    </div>
    <div className={styles.masonry}>{edition.photos.length ? edition.photos.map(photo =>
      <ArchivePhoto sheet active={!leaving} key={photo.base} photo={photo} />) : <ArchivePhoto sheet />}</div>
    {edition.speakers.length > 0 && <section className={styles.archivedSpeakers} aria-label={siteCopy.navigation.speakers}>
      <h3 className="label">{siteCopy.navigation.speakers}</h3>
      {edition.speakers.map(speaker => <figure key={speaker.name}>
        {speaker.photo && <DustImage active={!leaving} photo={speaker.photo} imageProps={{ sizes: "(max-width: 47.99rem) 30vw, 12vw" }} />}
        <figcaption>
          <h4>{speaker.name}</h4>
          {speaker.role !== TODO && <p>{speaker.role}</p>}
          {speaker.org !== TODO && <p>{speaker.org}</p>}
          {speaker.talk !== TODO && <p>{speaker.talk}</p>}
          {speaker.bio !== TODO && <p>{speaker.bio}</p>}
        </figcaption>
      </figure>)}
    </section>}
  </dialog>;
}

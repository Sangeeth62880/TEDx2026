"use client";

import { useEffect, useRef, useState } from "react";
import { siteCopy, TODO, type Edition } from "@/content/content";
import { lockScroll, nextFrame } from "@/lib/scroll";
import { useReducedMotion } from "@/lib/motion";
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
    let seed = final ? 2026 : 2020;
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

export function ArchivePhoto({ src, alt, sheet = false }: { src: string; alt: string; sheet?: boolean }) {
  const [failed,setFailed] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  const layer = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const img = image.current, canvas = layer.current;
    if (!sheet || reduced || !img || !canvas) return;
    const dialog = img.closest("dialog")!;
    let resolved = false;
    function update() {
      if (resolved || !img!.naturalWidth) return;
      const r = img!.getBoundingClientRect();
      const distance = Math.max(0,r.top-innerHeight/2,innerHeight/2-r.bottom);
      if (distance > innerHeight) return;
      const size = 1 + Math.round(31*Math.min(1,distance/(innerHeight*.45)));
      resolved = size === 1;
      canvas!.hidden = resolved;
      if (resolved) return;
      canvas!.width = Math.max(1,Math.round(r.width/size));
      canvas!.height = Math.max(1,Math.round(r.height/size));
      canvas!.getContext("2d")?.drawImage(img!,0,0,canvas!.width,canvas!.height);
    }
    const frame = nextFrame(update);
    dialog.addEventListener("scroll",update);
    window.addEventListener("resize",update);
    img.addEventListener("load",update);
    return () => {
      frame?.();
      dialog.removeEventListener("scroll",update);
      window.removeEventListener("resize",update);
      img.removeEventListener("load",update);
    };
  },[sheet,reduced,src]);
  return <div className={styles.photo} data-archive-photo="">
    {!src || src.startsWith(TODO) || failed ? <span>{siteCopy.photoPending}</span> :
      <><img ref={image} src={src} alt={alt} width={800} height={500} decoding="async" crossOrigin="anonymous" onError={() => setFailed(true)} />
      <canvas hidden ref={layer} aria-hidden="true" aria-label={siteCopy.archiveDisplay} /></>}
  </div>;
}

export function ContactSheet({ edition, close }: { edition: Edition; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const unlock = lockScroll();
    dialog.showModal();
    return () => { dialog.close(); unlock(); };
  },[]);
  return <dialog ref={ref} className={styles.sheet} data-lenis-prevent aria-labelledby="sheet-title"
    onCancel={event => {event.preventDefault(); close();}}
    onKeyDown={event => { if (event.key === "Tab") { event.preventDefault(); ref.current?.querySelector("button")?.focus(); } }}>
    <div className={styles.sheetBar}><span>{siteCopy.archive}</span><button autoFocus onClick={close}>{siteCopy.close} ×</button></div>
    <h2 id="sheet-title" className="display"><small>{edition.year}</small>{edition.name}</h2>
    <div className={styles.masonry}>{(edition.photos.length ? edition.photos : [TODO]).map((src,i) =>
      <ArchivePhoto sheet key={i} src={src} alt={edition.name + " · " + (i+1)} />)}</div>
  </dialog>;
}

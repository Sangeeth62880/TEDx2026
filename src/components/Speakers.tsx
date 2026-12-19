"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type TouchEvent } from "react";
import gsap from "gsap";
import { content, tba } from "@/content/content";
import { speakers as lineup, speakersSection as config, subjectImage, type SpeakerEntry } from "@/data/speakers";
import { SpeakerPanel } from "./SpeakerPanel";
import { PortraitStage } from "./speakers/PortraitStage";
import { createPassage, passageLengths, PINNED_MEDIA, type Passage, type PassageMode } from "./speakers/passage";
import styles from "./speakers.module.css";

/** A pending value never reaches the page: unrevealed names get the announcement copy, other gaps stay empty. */
const known = (value?: string) => tba(value) === "TBA" ? "" : value!;
const speakers: SpeakerEntry[] = lineup.map((speaker, index) => speaker.revealed
  ? { ...speaker, name: tba(speaker.name), role: known(speaker.role), talkTitle: known(speaker.talkTitle), bio: known(speaker.bio) }
  // Nothing about an unannounced speaker may reach the page, so their own photo and links are dropped too.
  : { id: `subject-${index + 1}`, name: config.copy.unrevealed, role: "", image: subjectImage, imageAlt: config.copy.unrevealed, revealed: false });
const count = speakers.length;
const lengths = passageLengths(count);
const lastEdition = Math.max(...content.editions.map(edition => edition.year));
const scrollKeys = new Set([" ", "PageUp", "PageDown", "ArrowUp", "ArrowDown", "Home", "End"]);

function Portrait({ speaker }: { speaker: SpeakerEntry }) {
  const single = /\.\w+$/.test(speaker.image);
  const set = (format: string) => config.imageWidths.map(width => `${speaker.image}-${width}.${format} ${width}w`).join(", ");
  const sizes = "(max-width: 47.99rem) 92vw, 36vw";
  return <picture>
    {!single && <><source type="image/avif" srcSet={set("avif")} sizes={sizes} /><source type="image/webp" srcSet={set("webp")} sizes={sizes} /></>}
    <img src={single ? speaker.image : `${speaker.image}-${config.imageWidths[0]}.webp`} alt={speaker.imageAlt || speaker.name}
      loading="lazy" decoding="async" data-unrevealed={!speaker.revealed || undefined} />
  </picture>;
}

export function Speakers() {
  const holder = useRef<HTMLElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const names = useRef<HTMLUListElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const flag = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLCanvasElement>(null);
  const passage = useRef<Passage | null>(null);
  const mode = useRef<PassageMode>("flow");
  const opener = useRef<HTMLButtonElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const stopGuard = useRef<(() => void) | null>(null);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const speaker = speakers[active];

  // The role opens under the active name, so the names below it move by its height. Transforms only.
  const arrange = useCallback((index: number) => {
    const items = [...names.current!.querySelectorAll<HTMLElement>("[data-speaker-item]")];
    const details = items.map(item => item.querySelector<HTMLElement>("[data-speaker-detail]")?.offsetHeight ?? 0);
    names.current!.style.setProperty("--detail", Math.max(0, ...details) + "px");
    items.forEach((item, i) => { item.style.setProperty("--shift", (i > index ? details[index] : 0) + "px"); });
    mark.current!.style.setProperty("--mark", items[index].offsetTop + "px");
    if (mode.current !== "pinned") {
      const list = names.current!, item = items[index];
      list.scrollTo({ left: item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2, behavior: mode.current === "flow" ? "smooth" : "instant" });
    }
  }, []);
  const current = useRef(0);
  useLayoutEffect(() => { current.current = active; arrange(active); }, [active, arrange]);

  const close = useCallback((restore = true) => {
    setOpen(false);
    passage.current?.hold(false);
    if (restore) opener.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const media = gsap.matchMedia();
    media.add({ pinned: PINNED_MEDIA, reduced: "(prefers-reduced-motion: reduce)", all: "all" }, context => {
      mode.current = context.conditions?.pinned ? "pinned" : context.conditions?.reduced ? "reduced" : "flow";
      let disposed = false;
      const stage = new PortraitStage(canvas.current!, mode.current === "reduced");
      stage.set(current.current);
      const images = [...frame.current!.querySelectorAll("img")];
      const control = passage.current = createPassage({
        mode: mode.current, count, stage,
        holder: holder.current!, view: view.current!, frame: frame.current!,
        line: line.current!, glow: glow.current!, flag: flag.current!, grid: grid.current!,
        cell: matchMedia("(max-width: 47.99rem)").matches ? config.portrait.mobileCellPx : config.portrait.cellPx,
        onActive: index => { setActive(index); setMessage([speakers[index].name, speakers[index].role].filter(Boolean).join(", ")); },
        onEscape: () => close(),
      });
      const near = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        images.forEach((image, index) => {
          image.loading = "eager";
          // A portrait that fails to load leaves the bare grid in the frame.
          void image.decode().then(() => { if (!disposed) stage.load(index, image, speakers[index].revealed); }, () => {});
        });
      }, { rootMargin: "100% 0px" });
      near.observe(document.getElementById("journey") ?? holder.current!);
      near.observe(holder.current!);
      let settle: ReturnType<typeof setTimeout> | undefined, first = true;
      const resize = new ResizeObserver(() => {
        if (first) { first = false; return; }
        clearTimeout(settle);
        settle = setTimeout(() => { arrange(current.current); control.measure(); }, config.resizeDebounceMs);
      });
      resize.observe(frame.current!);
      void document.fonts.ready.then(() => { if (!disposed) { arrange(current.current); control.measure(); } });
      return () => {
        disposed = true;
        clearTimeout(settle);
        near.disconnect();
        resize.disconnect();
        control.destroy();
        stage.destroy();
        passage.current = null;
      };
    });
    return () => { stopGuard.current?.(); media.revert(); };
  }, [arrange, close]);

  /** The first scroll gesture over an open panel closes it, and the rest of that gesture goes nowhere. */
  function guard() {
    stopGuard.current?.();
    if (mode.current !== "pinned") return;
    let closing = false, idle: ReturnType<typeof setTimeout> | undefined;
    const stop = () => {
      clearTimeout(idle);
      window.removeEventListener("wheel", wheel, true);
      window.removeEventListener("touchmove", wheel, true);
      window.removeEventListener("keydown", key, true);
      stopGuard.current = null;
    };
    const dismiss = () => { if (!closing) { closing = true; close(); } };
    function wheel(event: Event) {
      const panel = !closing && event.target instanceof Element ? event.target.closest("[data-speaker-panel]") : null;
      if (panel && panel.scrollHeight > panel.clientHeight + 1) return;
      if (event.cancelable) event.preventDefault();
      event.stopImmediatePropagation();
      dismiss();
      clearTimeout(idle);
      idle = setTimeout(stop, 180);
    }
    function key(event: globalThis.KeyboardEvent) {
      if (!scrollKeys.has(event.key) || (event.key === " " && event.target instanceof Element && event.target.closest("a, button"))) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      dismiss();
      stop();
    }
    window.addEventListener("wheel", wheel, { capture: true, passive: false });
    window.addEventListener("touchmove", wheel, { capture: true, passive: false });
    window.addEventListener("keydown", key, true);
    stopGuard.current = stop;
  }

  function openProfile() {
    if (!speaker.revealed) return;
    setOpen(true);
    passage.current?.hold(true);
    guard();
  }
  function closeProfile() {
    stopGuard.current?.();
    close();
  }

  function keys(event: KeyboardEvent) {
    if (open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
    const next = (passage.current?.target ?? active) + (event.key === "ArrowDown" ? 1 : -1);
    // Past either end the key scrolls the page as usual.
    if (next < 0 || next >= count) return;
    event.preventDefault();
    event.stopPropagation();
    passage.current?.goTo(next);
    if (document.activeElement?.closest("[data-speaker-item]"))
      names.current!.querySelectorAll<HTMLElement>("[data-speaker-item] > button")[next].focus({ preventScroll: true });
  }

  function swiped(event: TouchEvent) {
    const start = swipe.current, touch = event.changedTouches[0];
    swipe.current = null;
    if (!start || mode.current === "pinned" || open) return;
    const x = touch.clientX - start.x, y = touch.clientY - start.y;
    if (Math.abs(x) < config.mobile.swipePx || Math.abs(x) < Math.abs(y) * 1.4) return;
    passage.current?.goTo((passage.current.target) + (x < 0 ? 1 : -1));
  }

  return <section id="speakers" ref={holder} tabIndex={-1} className={styles.holder} aria-labelledby="speakers-heading"
    data-hud-index="04" data-hud-name={config.copy.index.toUpperCase()} onKeyDown={keys}
    style={{ "--speakers-run": lengths.reveal + lengths.slices + lengths.leave, "--name-ms": `${config.change.nameMs}ms` } as CSSProperties}>
    <div ref={view} className={styles.view}>
      <h2 id="speakers-heading" className="label" data-scan="late">{config.label}</h2>
      <p className={`display ${styles.headline}`} data-scan="late">{config.headline}</p>
      <div className={styles.body}>
        <i className={styles.hair} data-scan="late" aria-hidden="true" />
        <div className={styles.index}>
          <ul ref={names} role="list" aria-label={config.copy.index}>
            {speakers.map((entry, index) => <li key={entry.id} data-speaker-item data-scan data-active={index === active || undefined}>
              <button type="button" className="display" aria-current={index === active || undefined} data-cursor="link"
                onFocus={event => { if (event.currentTarget.matches(":focus-visible") && passage.current?.target !== index) passage.current?.goTo(index); }}
                onClick={() => { if (open) closeProfile(); passage.current?.goTo(index); }}>{entry.name}</button>
              {(entry.role || entry.talkTitle) && <p className={styles.detail} data-speaker-detail>
                {entry.role && <span>{entry.role}</span>}{entry.talkTitle && <span>{entry.talkTitle}</span>}
              </p>}
            </li>)}
            <li className={styles.markSlot} aria-hidden="true" role="presentation"><span ref={mark} className={styles.mark} data-scan /></li>
          </ul>
        </div>
        <div className={styles.side}>
          <div className={styles.portrait}>
            <div ref={frame} className={styles.frame} onTouchStart={event => { swipe.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }} onTouchEnd={swiped}>
              {speakers.map((entry, index) => <figure key={entry.id} aria-hidden={index !== active}>
                <Portrait speaker={entry} />
                <figcaption><strong>{entry.name}</strong>{entry.role && <span>{entry.role}</span>}{entry.talkTitle && <span>{entry.talkTitle}</span>}{entry.bio && <span>{entry.bio}</span>}</figcaption>
              </figure>)}
              <canvas ref={canvas} aria-hidden="true" />
              <span className={styles.corners} aria-hidden="true"><i /><i /><i /><i /></span>
              {speaker.revealed && <button type="button" className={styles.hit} tabIndex={-1} aria-hidden="true" data-cursor="link" onClick={openProfile} />}
            </div>
            <div className={styles.caption} data-scan>
              <p><span>{speaker.name}</span>{speaker.role && <span className={styles.captionRole}>{speaker.role}</span>}</p>
              <button ref={opener} type="button" data-cursor="link" aria-haspopup="dialog" hidden={!speaker.revealed} onClick={openProfile}>{config.copy.viewProfile}</button>
            </div>
          </div>
          <SpeakerPanel speaker={speaker} open={open} close={closeProfile} />
        </div>
        <i className={styles.hair} data-scan aria-hidden="true" />
      </div>
    </div>
    <div className={styles.overlay} aria-hidden="true">
      <canvas ref={grid} className={styles.grid} hidden />
      <div ref={glow} className={styles.glow} hidden />
      <div ref={line} className={styles.line} hidden />
      <div ref={flag} className={styles.flag} data-year={lastEdition} hidden>{config.intro.flag}</div>
    </div>
    <p className={styles.sr} aria-live="polite">{message}</p>
  </section>;
}

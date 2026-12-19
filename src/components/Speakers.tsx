"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type TouchEvent } from "react";
import gsap from "gsap";
import { tba } from "@/content/content";
import { speakers as lineup, speakersSection as config, subjectImage, type SpeakerEntry } from "@/data/speakers";
import { PortraitStage } from "./speakers/PortraitStage";
import { createProfileSwap } from "./speakers/profileSwap";
import { createPassage, PINNED_MEDIA, type Passage, type PassageMode } from "./speakers/passage";
import styles from "./speakers.module.css";

/** A pending value never reaches the page: unrevealed names get the announcement copy, other gaps stay empty. */
const known = (value?: string) => tba(value) === "TBA" ? "" : value!;
const speakers: SpeakerEntry[] = lineup.map((speaker, index) => speaker.revealed
  ? { ...speaker, name: tba(speaker.name), role: known(speaker.role), organisation: known(speaker.organisation), talkTitle: known(speaker.talkTitle), bio: known(speaker.bio) }
  // Nothing about an unannounced speaker may reach the page, so their own photo and links are dropped too.
  : { id: `subject-${index + 1}`, name: config.copy.unrevealed, role: config.copy.announcing, image: subjectImage, imageAlt: config.copy.unrevealed, revealed: false });
const count = speakers.length;
const two = (value: number) => String(value).padStart(2, "0");
const steps: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

function Portrait({ speaker }: { speaker: SpeakerEntry }) {
  const single = /\.\w+$/.test(speaker.image);
  const set = (format: string) => config.imageWidths.map(width => `${speaker.image}-${width}.${format} ${width}w`).join(", ");
  const sizes = "(max-width: 47.99rem) 92vw, 46vw";
  return <picture>
    {!single && <><source type="image/avif" srcSet={set("avif")} sizes={sizes} /><source type="image/webp" srcSet={set("webp")} sizes={sizes} /></>}
    <img src={single ? speaker.image : `${speaker.image}-${config.imageWidths[0]}.webp`} alt={speaker.imageAlt || speaker.name}
      loading="lazy" decoding="async" data-unrevealed={!speaker.revealed || undefined} />
  </picture>;
}

/** Every child of a `data-line` mask is one line of the profile change. */
function Profile({ speaker, index, active }: { speaker: SpeakerEntry; index: number; active: boolean }) {
  const { copy } = config;
  const links = (["linkedin", "instagram", "website"] as const).filter(key => speaker.links?.[key]);
  const role = [speaker.role, speaker.organisation].filter(Boolean).join(" · ");
  return <article className={styles.profile} data-profile data-active={active || undefined} inert={!active}>
    <div data-line><p className={`label ${styles.number}`}>{two(index + 1)} / {two(count)}</p></div>
    <div data-line className={styles.nameLine}><h3 className={`display ${styles.name}`} data-name>{speaker.name}</h3></div>
    {role && <div data-line><p className={`label ${styles.role}`}>{role}</p></div>}
    <div data-line className={styles.ruleLine} aria-hidden="true"><i data-rule className={styles.rule} /></div>
    {speaker.talkTitle && <div data-line><p className={`display ${styles.talk}`}>{speaker.talkTitle}</p></div>}
    {speaker.bio && <div data-line><p className={styles.bio}>{speaker.bio}</p></div>}
    {!speaker.revealed && <div data-line><p className={styles.bio}>
      <a className={styles.follow} href={config.instagram} target="_blank" rel="noopener noreferrer" data-cursor="link">{copy.follow.before}<span>{copy.follow.handle}</span>{copy.follow.after}</a>
    </p></div>}
    {links.length > 0 && <div data-line><ul className={`label ${styles.links}`} role="list">{links.map(key =>
      <li key={key}><a href={speaker.links![key]} target="_blank" rel="noopener noreferrer" data-cursor="link">{copy.links[key]} <span aria-hidden="true">↗</span></a></li>)}</ul></div>}
  </article>;
}

export function Speakers() {
  const holder = useRef<HTMLElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const numbers = useRef<HTMLUListElement>(null);
  const profiles = useRef<HTMLDivElement>(null);
  const passage = useRef<Passage | null>(null);
  const mode = useRef<PassageMode>("flow");
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [active, setActive] = useState(0);
  const [message, setMessage] = useState("");

  /** A name that would need a third line gets smaller, on its own. */
  const fit = useCallback(() => {
    for (const name of profiles.current!.querySelectorAll<HTMLElement>("[data-name]")) {
      name.style.removeProperty("--fit");
      for (let scale = 1; scale > .4; scale -= .04) {
        if (scale < 1) name.style.setProperty("--fit", scale.toFixed(2));
        const style = getComputedStyle(name);
        const height = name.clientHeight - parseFloat(style.paddingBlockStart) - parseFloat(style.paddingBlockEnd);
        if (Math.round(height / parseFloat(style.lineHeight)) <= config.profile.maxNameLines && name.scrollWidth <= name.clientWidth) break;
      }
    }
  }, []);
  const current = useRef(0);
  useEffect(() => {
    current.current = active;
    // Where the index row scrolls sideways, it follows the active number.
    const list = numbers.current!, item = list.children[active] as HTMLElement;
    if (list.scrollWidth > list.clientWidth) list.scrollTo({ left: item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2, behavior: mode.current === "flow" ? "smooth" : "instant" });
  }, [active]);

  useEffect(() => {
    const media = gsap.matchMedia();
    media.add({ pinned: PINNED_MEDIA, reduced: "(prefers-reduced-motion: reduce)", all: "all" }, context => {
      mode.current = context.conditions?.pinned ? "pinned" : context.conditions?.reduced ? "reduced" : "flow";
      let disposed = false;
      const stage = new PortraitStage(canvas.current!, mode.current === "reduced");
      stage.set(current.current);
      const images = [...frame.current!.querySelectorAll("img")];
      const swap = createProfileSwap([...profiles.current!.querySelectorAll<HTMLElement>("[data-profile]")], current.current);
      const control = passage.current = createPassage({
        mode: mode.current, count, stage,
        holder: holder.current!, view: view.current!, frame: frame.current!,
        cell: matchMedia("(max-width: 47.99rem)").matches ? config.portrait.mobileCellPx : config.portrait.cellPx,
        onActive: (index, animate) => {
          swap.show(index, animate && mode.current !== "reduced");
          setActive(index);
          setMessage([speakers[index].name, speakers[index].role].filter(Boolean).join(", "));
        },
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
        settle = setTimeout(() => { fit(); control.measure(); }, config.resizeDebounceMs);
      });
      resize.observe(frame.current!);
      resize.observe(numbers.current!);
      fit();
      void document.fonts.ready.then(() => { if (!disposed) { fit(); control.measure(); } });
      return () => {
        disposed = true;
        clearTimeout(settle);
        near.disconnect();
        resize.disconnect();
        control.destroy();
        swap.destroy();
        stage.destroy();
        passage.current = null;
      };
    });
    return () => media.revert();
  }, [fit]);

  function keys(event: KeyboardEvent) {
    const step = steps[event.key];
    if (!step || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const next = (passage.current?.target ?? active) + step;
    // Past either end the key scrolls the page as usual.
    if (next < 0 || next >= count) return;
    event.preventDefault();
    event.stopPropagation();
    passage.current?.goTo(next);
    if (numbers.current!.contains(document.activeElement))
      numbers.current!.querySelectorAll("button")[next].focus({ preventScroll: true });
  }

  function swiped(event: TouchEvent) {
    const start = swipe.current, touch = event.changedTouches[0];
    swipe.current = null;
    if (!start || mode.current === "pinned") return;
    const x = touch.clientX - start.x, y = touch.clientY - start.y;
    if (Math.abs(x) < config.mobile.swipePx || Math.abs(x) < Math.abs(y) * 1.4) return;
    passage.current?.goTo(passage.current.target + (x < 0 ? 1 : -1));
  }

  return <section id="speakers" ref={holder} tabIndex={-1} className={styles.holder} aria-labelledby="speakers-heading"
    data-hud-index="04" data-hud-name={config.copy.heading.toUpperCase()} onKeyDown={keys}
    style={{ "--speakers-run": config.pin.perSpeakerVh * count, "--slide-ms": `${config.markSlideMs}ms`, "--mark-ms": `${config.enter.markMs}ms` } as CSSProperties}>
    <div ref={view} className={styles.view}>
      <header className={styles.header} data-enter>
        <h2 id="speakers-heading" className={`display ${styles.heading}`}>{config.copy.heading}</h2>
        <ul ref={numbers} role="list" aria-label={config.copy.heading} className={styles.index} style={{ "--active": active } as CSSProperties}>
          {speakers.map((entry, index) => <li key={entry.id} data-speaker-item>
            <button type="button" aria-label={`${config.copy.slot} ${index + 1}: ${entry.name}`} aria-current={index === active || undefined} data-cursor="link"
              onFocus={event => { if (event.currentTarget.matches(":focus-visible")) passage.current?.reveal(); }}
              onClick={() => passage.current?.goTo(index)}>{two(index + 1)}</button>
            {entry.revealed && <span className={styles.tip} aria-hidden="true">{entry.name}</span>}
          </li>)}
          <li className={styles.markSlot} aria-hidden="true" role="presentation"><span className={styles.mark} /><span className={styles.segment} /></li>
        </ul>
      </header>
      <div className={styles.spotlight}>
        <div ref={frame} className={styles.frame} onTouchStart={event => { swipe.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }} onTouchEnd={swiped}>
          {speakers.map((entry, index) => <figure key={entry.id} aria-hidden={index !== active}>
            <Portrait speaker={entry} />
            <figcaption><strong>{entry.name}</strong>{entry.role && <span>{entry.role}</span>}{entry.talkTitle && <span>{entry.talkTitle}</span>}{entry.bio && <span>{entry.bio}</span>}</figcaption>
          </figure>)}
          <canvas ref={canvas} aria-hidden="true" />
          <span className={styles.corners} aria-hidden="true"><i /><i /><i /><i /></span>
        </div>
        <div ref={profiles} className={styles.profiles}>
          {speakers.map((entry, index) => <Profile key={entry.id} speaker={entry} index={index} active={index === active} />)}
        </div>
      </div>
    </div>
    <p className={styles.sr} aria-live="polite">{message}</p>
  </section>;
}

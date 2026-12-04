"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import { siteCopy, tba, type Speaker } from "@/content/content";
import { clampUnit } from "@/lib/baseline";
import { claimAnomaly, hasFinePointer, motionPriority, prefersReducedMotion, useReducedMotion } from "@/lib/motion";
import { lockScroll, nextFrame } from "@/lib/scroll";
import { scrambleText } from "@/lib/scramble";
import { subjectsTransition } from "@/lib/subjectsTransition";
import { documentBox } from "@/lib/documentBox";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { setDustImageOffset } from "@/gl/DustImage";
import { DustImage } from "./DustImage";
import { TextLink } from "./global/Links";
import styles from "./speakers.module.css";

const bars = [12, 8, 15, 10, 13, 9];
type Subject = { speaker: Speaker; id: string };

function Redaction({ length }: { length: number }) {
  const label = useRef<HTMLSpanElement>(null);
  const cancel = useRef<() => void>(undefined);
  const blocks = "█".repeat(length);

  useEffect(() => {
    const glyphs = label.current!;
    const row = glyphs.closest("li")!;
    let hovered = false;
    function enter(event: globalThis.PointerEvent) {
      if (hovered || event.pointerType === "touch" || !hasFinePointer() || prefersReducedMotion()) return;
      hovered = true;
      cancel.current?.();
      cancel.current = scrambleText(glyphs, blocks, motionPriority.interaction, 15, true);
    }
    const leave = () => { hovered = false; };
    row.addEventListener("pointermove", enter);
    row.addEventListener("pointerleave", leave);
    return () => {
      row.removeEventListener("pointermove", enter);
      row.removeEventListener("pointerleave", leave);
      cancel.current?.();
    };
  }, [blocks]);

  return <div className={styles.redaction} data-redaction>
    <span className={styles.sr}>{siteCopy.redacted}</span>
    <span className={styles.blocks} ref={label} aria-hidden="true" style={{ width: length + "ch" }}>{blocks}</span>
  </div>;
}

function FitName({ name }: { name: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const span = ref.current!;
    const cell = span.parentElement!;
    function fit() {
      span!.style.fontSize = "";
      const natural = span!.getBoundingClientRect().width;
      if (natural > cell.clientWidth) {
        const base = parseFloat(getComputedStyle(span!).fontSize);
        span!.style.fontSize = base * cell.clientWidth / natural * .995 + "px";
      }
    }
    const resize = new ResizeObserver(fit);
    resize.observe(cell);
    document.fonts.addEventListener("loadingdone", fit);
    fit();
    return () => { resize.disconnect(); document.fonts.removeEventListener("loadingdone", fit); };
  }, [name]);
  return <span className={styles.nameCell}><span ref={ref} className={`display ${styles.name}`}>{name}</span></span>;
}

function SubjectDialog({ current, next, close, navigate, photos, photoIndex }: {
  current: Subject;
  photos: readonly (Speaker["photo"] | undefined)[];
  photoIndex: number;
  next?: Subject;
  close: () => void;
  navigate: (subject: Subject) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { speaker } = current;
  const [leaving, setLeaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const reduced = useReducedMotion();
  function requestClose() {
    if (!speaker.photo || reduced) { close(); return; }
    if (timer.current) return;
    setLeaving(true);
    timer.current = setTimeout(close, 450);
  }
  useEffect(() => {
    const dialog = ref.current!;
    const unlock = lockScroll();
    dialog.showModal();
    window.dispatchEvent(new Event("dust:wake"));
    return () => { clearTimeout(timer.current); dialog.close(); unlock(); window.dispatchEvent(new Event("dust:wake")); };
  }, []);
  return <dialog ref={ref} className={styles.dialog} data-lenis-prevent aria-labelledby="subject-title"
    onCancel={event => { event.preventDefault(); requestClose(); }}
    onKeyDown={event => {
      if (event.key !== "Tab") return;
      const focusable = [...ref.current!.querySelectorAll<HTMLElement>("button, a[href]")];
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }}>
    <header className={`label ${styles.dialogHead}`}>
      <span>{siteCopy.subjects}</span>
      <button type="button" autoFocus onClick={requestClose}>{siteCopy.close} ×</button>
    </header>
    <div className={styles.subjectView}>
      {photos.some(Boolean) && <DustImage photos={photos} active={!leaving} index={photoIndex} className={`${styles.portrait} ${styles.subjectPhoto}`} transition="interaction" />}
      <div className={styles.subjectCopy}>
        <p className="label">{tba([speaker.role, speaker.org].filter(Boolean).map(value => tba(value)).join(" / "))}</p>
        <h2 className={styles.subjectName} id="subject-title"><FitName name={tba(speaker.name)} /></h2>
        <p className={styles.talk}>{tba(speaker.talk)}</p>
        <p className={styles.bio} title={tba(speaker.bio)}>{tba(speaker.bio)}</p>
        {next && <div onClick={event => {
          if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          navigate(next);
        }}><TextLink href={`/#${next.id}`}>{siteCopy.nextSubject}</TextLink></div>}
      </div>
    </div>
  </dialog>;
}

export function Speakers({ speakers }: { speakers: Speaker[] }) {
  const root = useRef<HTMLElement>(null);
  const floating = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const origin = useRef("");
  const previewPoint = useRef({ x: 0, y: 0 });
  const reduced = useReducedMotion();
  const visible = speakers.map((speaker, i): Subject => {
    const slug = (speaker.slug || speaker.name).normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
    return { speaker, id: "subject-" + encodeURIComponent(slug || String(i + 1)) };
  });
  const photos = useMemo(() => speakers.map(speaker => speaker.photo), [speakers]);
  const entries = visible.length ? visible : bars.map(() => null);
  const [active, setActive] = useState<string>();
  const [preview, setPreview] = useState<{ subject: Subject; leaving: boolean }>();
  const current = visible.find(subject => subject.id === active && !subject.speaker.hidden);
  const announced = visible.filter(subject => !subject.speaker.hidden);
  const pending = visible.length === 0 || visible.some(subject => subject.speaker.hidden);
  const next = current && announced.length > 1
    ? announced[(announced.indexOf(current) + 1) % announced.length] : undefined;

  useEffect(() => {
    function sync() { setActive(location.hash.slice(1)); }
    sync();
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);

  useEffect(() => {
    if (reduced) return;
    const section = root.current!;
    const frames = [...document.querySelectorAll<HTMLElement>("#journey [data-frame]")];
    const archive = document.getElementById("journey")!;
    const lastRedaction = section.querySelector<HTMLElement>("li:last-child [data-redaction]");
    const sectionBox = documentBox(section), redactionBox = lastRedaction ? documentBox(lastRedaction) : undefined;
    const measure = () => { sectionBox.measure(); redactionBox?.measure(); };
    ScrollTrigger.addEventListener("refresh", measure);
    let lastStep = -1;
    let last = -1;
    let interrupted = false;
    let release: (() => void) | undefined;
    function settle() { release?.(); release = undefined; }
    function interrupt() { interrupted = true; settle(); }
    function scrub() {
      if (lastRedaction && redactionBox && !document.querySelector("#store[data-scanning]")) {
        const position = redactionBox.read().top / innerHeight;
        const step = Math.floor(clampUnit((.86 - position) / .37) * 5);
        if (step !== lastStep) {
          lastStep = step;
          lastRedaction.toggleAttribute("data-breakup", step > 0);
          if (step) lastRedaction.style.setProperty("--redaction-pixel", `${[0, 8, 17, 28, 44, 64][step]}px`);
        }
      }
      const measured = subjectsTransition(sectionBox.read().top);
      if (measured === 0 || measured === 1) { settle(); interrupted = false; }
      else if (!release && !interrupted) {
        release = claimAnomaly(motionPriority.reveal, interrupt);
        interrupted = !release;
      }
      const progress = interrupted ? 1 : measured;
      section.toggleAttribute("data-transition-interrupted", interrupted);
      if (progress === last) return;
      last = progress;
      const wipe = clampUnit((progress - .24) / .76);
      section.style.setProperty("--wipe", String(wipe));
      archive.style.setProperty("--ruler-opacity", String(1 - clampUnit((progress - .12) / .65)));
      frames.forEach((frame, i) => {
        const collapse = clampUnit((progress - i * .024) / .57);
        frame.dataset.dustExit = String(collapse);
        frame.style.setProperty("--exit-width", String(1 - collapse * .98));
        if (collapse > .1 && collapse < 1) {
          const width = 10 * (1 - clampUnit((collapse - .1) / .7) * .98);
          const points = Array.from({ length: 5 }, (_, band) => {
            const center = 10 + band * 20;
            return `${center - width}% 0%, ${center - width}% 100%, ${center + width}% 100%, ${center + width}% 0%`;
          });
          frame.style.setProperty("--exit-clip", `polygon(${points.join(",")})`);
        } else frame.style.removeProperty("--exit-clip");
        frame.style.setProperty("--exit-y", collapse * collapse * 150 + "px");
        frame.style.setProperty("--exit-opacity", String(1 - clampUnit((collapse - .56) / .44)));
      });
    }
    gsap.ticker.add(scrub);
    scrub();
    return () => {
      gsap.ticker.remove(scrub);
      ScrollTrigger.removeEventListener("refresh", measure);
      settle();
      section.removeAttribute("data-transition-interrupted");
      lastRedaction?.removeAttribute("data-breakup");
      lastRedaction?.style.removeProperty("--redaction-pixel");
      section.style.removeProperty("--wipe");
      archive.style.removeProperty("--ruler-opacity");
      frames.forEach(frame => { frame.style.removeProperty("--exit-clip"); delete frame.dataset.dustExit; });
      frames.forEach(frame => ["--exit-width","--exit-y","--exit-opacity"].forEach(property => frame.style.removeProperty(property)));
    };
  }, [reduced]);

  const previewId = preview?.subject.id;
  useEffect(() => {
    const plane = floating.current;
    if (!plane || !previewId || reduced) return;
    const { x: startX, y: startY } = previewPoint.current;
    let x = startX, y = startY;
    function track() {
      const point = previewPoint.current;
      x += (point.x - x) * .12;
      y += (point.y - y) * .12;
      const left = Math.max(16, Math.min(innerWidth - plane!.offsetWidth - 16, x + 24));
      const top = Math.max(16, Math.min(innerHeight - plane!.offsetHeight - 16, y - plane!.offsetHeight * .52));
      plane!.style.transform = `translate3d(${left}px,${top}px,0)`;
      setDustImageOffset(plane!, left, top);
    }
    gsap.ticker.add(track);
    track();
    return () => { gsap.ticker.remove(track); };
  }, [previewId, reduced]);

  function open(subject: Subject, button: HTMLButtonElement) {
    opener.current = button;
    origin.current = location.hash;
    const bounds = button.getBoundingClientRect();
    window.dispatchEvent(new CustomEvent("dust:burst", { detail: {
      x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2,
    } }));
    setPreview(undefined);
    history.pushState(null, "", "#" + subject.id);
    setActive(subject.id);
  }
  function close() {
    history.replaceState(null, "", location.pathname + location.search + origin.current);
    setActive(undefined);
    nextFrame(() => (opener.current ?? root.current)?.focus({ preventScroll: true }));
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    previewPoint.current = { x: event.clientX, y: event.clientY };
  }
  function show(subject: Subject) {
    if (subject.speaker.photo && !current && hasFinePointer() && !prefersReducedMotion() && innerWidth >= 768) setPreview({ subject, leaving: false });
  }
  function hide(subject: Subject) {
    setPreview(value => value?.subject.id === subject.id ? { ...value, leaving: true } : value);
  }

  return <section className={styles.section} ref={root} id="speakers" tabIndex={-1} aria-labelledby="speakers-heading"
    data-hud-index="04" data-hud-name={siteCopy.subjectsName}>
    <h2 id="speakers-heading" className="label">{siteCopy.subjects}</h2>
    <ol className={styles.index}>
      {entries.map((subject, i) => {
        const code = siteCopy.subjectPrefix + String(i + 1).padStart(2, "0");
        const speaker = subject?.speaker;
        return <li key={subject?.id ?? i} className={styles.row}>
          {subject && speaker && !speaker.hidden ?
            <button className={styles.entry} type="button" data-cursor="media" data-cursor-label={siteCopy.view}
              onPointerEnter={event => { if (event.pointerType !== "touch") { move(event); show(subject); } }}
              onPointerMove={move} onPointerLeave={() => hide(subject)}
              onFocus={event => {
                if (!event.currentTarget.matches(":focus-visible")) return;
                const r = event.currentTarget.getBoundingClientRect();
                previewPoint.current = { x: r.left + r.width * .64, y: r.top + r.height / 2 };
                show(subject);
              }}
              onBlur={() => hide(subject)} onClick={event => open(subject, event.currentTarget)}>
              <span className={styles.code}>{code}</span>
              <FitName name={tba(speaker.name)} />
              <span className={styles.role}>{tba(speaker.role)}<span>{tba(speaker.org)}</span></span>
            </button> : <div className={styles.entry}>
              <span className={styles.code}>{code}</span>
              <Redaction length={bars[i % bars.length]} />
            </div>}
        </li>;
      })}
    </ol>
    {pending && <p className={`label ${styles.status}`}>{tba(siteCopy.lineupStatus)}</p>}
    {preview && !current && !reduced && createPortal(
      <div ref={floating} data-dust-offset data-dust-fixed className={styles.preview} aria-hidden="true">
        <DustImage photos={photos} index={visible.indexOf(visible.find(subject => subject.id === preview.subject.id)!)} className={styles.portrait} transition="interaction" active={!preview.leaving} onExit={() => setPreview(undefined)} />
      </div>, document.body)}
    {current && createPortal(
      <SubjectDialog current={current} photos={photos} photoIndex={visible.indexOf(current)} next={next} close={close} navigate={subject => {
        history.replaceState(null, "", "#" + subject.id);
        setActive(subject.id);
      }} />, document.body)}
  </section>;
}

"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { content, siteCopy, tba, type Speaker } from "@/content/content";
import { clampUnit } from "@/lib/baseline";
import { claimAnomaly, motionPriority, useReducedMotion } from "@/lib/motion";
import { lockScroll, nextFrame } from "@/lib/scroll";
import { subjectsTransition } from "@/lib/subjectsTransition";
import { documentBox } from "@/lib/documentBox";
import { DustImage } from "./DustImage";
import { TextLink } from "./global/Links";
import { SectionWipe } from "./SectionWipe";
import styles from "./speakers.module.css";

type Subject = { speaker: Speaker; id: string };

function SubjectDialog({ current, next, close, navigate }: {
  current: Subject;
  next?: Subject;
  close: () => void;
  navigate: (subject: Subject) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const { speaker } = current;
  const affiliation = [speaker.role, speaker.org].map(tba).filter(value => value !== "TBA");
  const talk = tba(speaker.talk);

  useEffect(() => {
    const dialog = ref.current!;
    const unlock = lockScroll();
    dialog.showModal();
    return () => { dialog.close(); unlock(); };
  }, []);

  useEffect(() => {
    ref.current?.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [current.id]);

  return <dialog ref={ref} className={styles.dialog} data-lenis-prevent aria-labelledby="subject-title"
    onCancel={event => { event.preventDefault(); close(); }}>
    <div className={styles.dialogHead}>
      <button type="button" className="label" onClick={close}>{siteCopy.close} ×</button>
    </div>
    <div className={styles.subjectView}>
      {speaker.photo && <DustImage key={current.id} photo={speaker.photo} className={styles.subjectPhoto} transition="interaction"
        imageProps={{ alt: "", sizes: "(max-width: 47.99rem) 75vw, 40vw" }} />}
      <div className={styles.subjectCopy}>
        <h2 ref={title} tabIndex={-1} className="display" id="subject-title">{tba(speaker.name)}</h2>
        {affiliation.length > 0 && <p className="label">{affiliation.join(" / ")}</p>}
        {talk !== "TBA" && <p className={styles.talk}>{talk}</p>}
        <p className={styles.bio} data-tba={tba(speaker.bio) === "TBA" || undefined}>{tba(speaker.bio)}</p>
        {next && <button type="button" className={`label ${styles.profile}`} onClick={() => navigate(next)}>
          {siteCopy.nextSubject} <span aria-hidden="true">→</span>
        </button>}
      </div>
    </div>
  </dialog>;
}

export function Speakers({ speakers, archive }: { speakers: Speaker[]; archive: boolean }) {
  const root = useRef<HTMLElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const origin = useRef("");
  const reduced = useReducedMotion();
  const announced = speakers.flatMap((speaker, i): Subject[] => {
    if (speaker.hidden || tba(speaker.name) === "TBA") return [];
    const slug = (speaker.slug || speaker.name).normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
    return [{ speaker, id: "subject-" + encodeURIComponent(slug || String(i + 1)) }];
  });
  const [active, setActive] = useState("");
  const current = announced.find(subject => subject.id === active);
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
    const sectionBox = documentBox(section);
    ScrollTrigger.addEventListener("refresh", sectionBox.measure);
    let last = -1;
    let interrupted = false;
    let release: (() => void) | undefined;
    function settle() { release?.(); release = undefined; }
    function interrupt() { interrupted = true; settle(); }
    function scrub() {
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
      archive.style.setProperty("--ruler-opacity", String(1 - clampUnit((progress - .12) / .65)));
      frames.forEach((frame, i) => {
        const collapse = clampUnit((progress - i * .024) / .57);
        frame.style.setProperty("--exit-width", String(1 - collapse * .98));
        if (collapse > .1 && collapse < 1) {
          const width = 10 * (1 - clampUnit((collapse - .1) / .7) * .98);
          const points = Array.from({ length: 5 }, (_, band) => {
            const center = 10 + band * 20;
            return `${center - width}% 0%, ${center - width}% 100%, ${center + width}% 100%, ${center + width}% 0%`;
          });
          frame.style.clipPath = `polygon(${points.join(",")})`;
        } else frame.style.clipPath = "";
        frame.style.setProperty("--exit-y", collapse * collapse * 150 + "px");
        frame.style.setProperty("--exit-opacity", String(1 - clampUnit((collapse - .56) / .44)));
      });
    }
    gsap.ticker.add(scrub);
    scrub();
    return () => {
      gsap.ticker.remove(scrub);
      ScrollTrigger.removeEventListener("refresh", sectionBox.measure);
      settle();
      section.removeAttribute("data-transition-interrupted");
      archive.style.removeProperty("--ruler-opacity");
      frames.forEach(frame => { frame.style.clipPath = ""; });
      frames.forEach(frame => ["--exit-width","--exit-y","--exit-opacity"].forEach(property => frame.style.removeProperty(property)));
    };
  }, [reduced]);

  function open(subject: Subject, button: HTMLButtonElement) {
    opener.current = button;
    origin.current = location.hash;
    history.pushState(null, "", "#" + subject.id);
    setActive(subject.id);
  }

  function close() {
    history.replaceState(null, "", location.pathname + location.search + origin.current);
    setActive("");
    nextFrame(() => (opener.current ?? root.current)?.focus({ preventScroll: true }));
  }

  return <section className={styles.section} ref={root} id="speakers" tabIndex={-1} aria-labelledby="speakers-heading"
    data-hud-index="04" data-hud-name={siteCopy.subjectsName}>
    <div className={styles.lineup}>
      <div>
        <p className={`label ${styles.lineupLabel}`}>{content.event.title}</p>
        <h2 id="speakers-heading" className={`display ${styles.lineupTitle}`}>{siteCopy.navigation.speakers}</h2>
      </div>
      <div className={styles.lineupInfo}>
        {announced.length === 0 && <p className={styles.status}>{siteCopy.lineupStatus}</p>}
        {announced.length > 0 && announced.length < speakers.length && <p className={styles.status}>{siteCopy.moreSpeakersSoon}</p>}
        {archive && <TextLink href="#past-speakers" arrow="↓">{siteCopy.browsePastSpeakers}</TextLink>}
      </div>
    </div>
    {announced.length > 0 && <ul className={styles.roster} role="list">{announced.map(subject => {
      const { speaker } = subject;
      const role = tba(speaker.role);
      return <li key={subject.id}>
        {speaker.photo && <DustImage photo={speaker.photo} className={styles.rosterPhoto} transition="static"
          imageProps={{ alt: "", sizes: "72px" }} />}
        <div className={styles.rosterCopy}>
          <h3>{tba(speaker.name)}</h3>
          {role !== "TBA" && <p className="label">{role}</p>}
        </div>
        <button type="button" className={`label ${styles.profile}`} aria-haspopup="dialog"
          aria-label={`${siteCopy.speakerProfile} — ${tba(speaker.name)}`}
          onClick={event => open(subject, event.currentTarget)}>{siteCopy.speakerProfile} <span aria-hidden="true">↗</span></button>
      </li>;
    })}</ul>}
    {current && createPortal(<SubjectDialog current={current} next={next} close={close} navigate={subject => {
      history.replaceState(null, "", "#" + subject.id);
      setActive(subject.id);
    }} />, document.body)}
    <SectionWipe className={styles.outro} />
  </section>;
}

"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import { speakersSection, type SpeakerEntry } from "@/data/speakers";
import styles from "./speakers.module.css";

const { copy } = speakersSection;

/** A speaker's profile. It slides over the portrait column only and keeps focus until it closes. */
export function SpeakerPanel({ speaker, open, close }: { speaker: SpeakerEntry; open: boolean; close: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    root.current!.scrollTop = 0;
    button.current!.focus({ preventScroll: true });
  }, [open]);

  function keys(event: KeyboardEvent) {
    if (event.key === "Escape") { event.stopPropagation(); close(); return; }
    if (event.key !== "Tab") return;
    const stops = root.current!.querySelectorAll<HTMLElement>("a[href], button");
    const first = stops[0], last = stops[stops.length - 1];
    if (document.activeElement === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }

  const links = [[copy.linkedin, speaker.links?.linkedin], [copy.website, speaker.links?.website]].filter(([, href]) => href);
  return <div ref={root} className={styles.panel} data-speaker-panel data-open={open || undefined} inert={!open} data-lenis-prevent
    role="dialog" aria-modal={open || undefined} aria-labelledby="speaker-panel-name" onKeyDown={keys}>
    <button ref={button} type="button" className={`label ${styles.close}`} data-cursor="link" onClick={close}>{copy.close} <span aria-hidden="true">×</span></button>
    <div className={styles.panelBody}>
      <h3 id="speaker-panel-name" className={`display ${styles.panelName}`}>{speaker.name}</h3>
      {speaker.role && <p className="label">{speaker.role}</p>}
      {speaker.talkTitle && <p className={styles.talk}>{speaker.talkTitle}</p>}
      {speaker.bio && <p className={styles.bio}>{speaker.bio}</p>}
      {links.length > 0 && <ul className={`label ${styles.links}`} role="list">{links.map(([label, href]) =>
        <li key={label}><a href={href} target="_blank" rel="noopener noreferrer" data-cursor="link">{label}</a></li>)}</ul>}
    </div>
  </div>;
}

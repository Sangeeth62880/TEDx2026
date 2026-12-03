"use client";

import type { CSSProperties } from "react";
import type { Speaker } from "@/content/content";
import { useSectionSelection } from "./use-section-selection";

export function SpeakerLineup({ speakers }: { speakers: Speaker[] }) {
  const choices = speakers.length > 1;
  const hasPortrait = speakers.some(speaker => speaker.portrait);
  const { active, choose, enhanced, animate } = useSectionSelection(speakers, "speaker");

  return (
    <ul className="speaker-lineup" role="list" data-enhanced={choices && enhanced ? "" : undefined}
      style={{ "--speaker-count": speakers.length } as CSSProperties}>
      {speakers.map(({ id, name, role, portrait, talkTitle, bio }) => {
        const target = `speaker-${id}`;
        const selected = active === id;
        return (
          <li key={id} role="listitem">
            <header className="speaker-label">
              <h3 id={target}>{choices ? (
                <a href={`#${encodeURIComponent(target)}`} aria-expanded={enhanced ? selected : undefined}
                  aria-controls={`${target}-details`} onClick={event => choose(event, id)}>
                  <span className="speaker-name">{name}</span><small>{role}</small>
                </a>
              ) : name}</h3>
              {!choices && <p>{role}</p>}
            </header>
            <article className="speaker-detail" id={`${target}-details`} aria-labelledby={target}
              hidden={choices && enhanced && !selected}>
              {portrait ? (
                <div className="speaker-photo">
                  <img src={portrait.src} alt={portrait.alt} loading="lazy" decoding="async" />
                  {choices && selected && animate && (
                    <img className="speaker-photo-strip" src={portrait.src} alt="" aria-hidden="true"
                      loading="lazy" decoding="async" />
                  )}
                </div>
              ) : hasPortrait && <div className="speaker-photo speaker-photo-empty" aria-hidden="true" />}
              {talkTitle && <h4>{talkTitle}</h4>}
              {bio && <p>{bio}</p>}
            </article>
          </li>
        );
      })}
    </ul>
  );
}

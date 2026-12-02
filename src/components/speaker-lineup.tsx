"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import type { Speaker } from "@/content/content";

function speakerAnchor(id: string) {
  return `speaker-${id}`;
}

export function SpeakerLineup({ speakers }: { speakers: Speaker[] }) {
  const first = speakers[0]?.id;
  const [selection, setSelection] = useState<{ id: string; animate: boolean } | null>(null);
  const anchor = useRef<{ element: HTMLAnchorElement; top: number } | null>(null);
  const choices = speakers.length > 1;
  const hasPortrait = speakers.some(speaker => speaker.portrait);
  const active = speakers.some(speaker => speaker.id === selection?.id) ? selection?.id : first;

  useEffect(() => {
    function syncHash() {
      const entry = speakers.find(({ id }) => location.hash === `#${encodeURIComponent(speakerAnchor(id))}`);
      const id = entry?.id ?? first;
      setSelection(id ? { id, animate: false } : null);
    }

    syncHash();
    window.addEventListener("hashchange", syncHash);
    window.addEventListener("popstate", syncHash);
    return () => {
      window.removeEventListener("hashchange", syncHash);
      window.removeEventListener("popstate", syncHash);
    };
  }, [first, speakers]);

  useLayoutEffect(() => {
    const previous = anchor.current;
    anchor.current = null;
    if (previous?.element.isConnected) {
      window.scrollBy({ top: previous.element.getBoundingClientRect().top - previous.top, behavior: "instant" });
    }
  }, [active]);

  function choose(event: MouseEvent<HTMLAnchorElement>, id: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const url = event.currentTarget.hash;
    if (location.hash !== url) history.pushState(null, "", url);
    if (id === active) return;
    if (matchMedia("(max-width: 700px)").matches) {
      anchor.current = { element: event.currentTarget, top: event.currentTarget.getBoundingClientRect().top };
    }
    setSelection({ id, animate: true });
  }

  return (
    <ul className="speaker-lineup" role="list" data-enhanced={choices && selection !== null ? "" : undefined}
      style={{ "--speaker-count": speakers.length } as CSSProperties}>
      {speakers.map(({ id, name, role, portrait, talkTitle, bio }) => {
        const target = speakerAnchor(id);
        const selected = active === id;
        const enhanced = selection !== null;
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
                  {choices && selected && selection?.animate && (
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

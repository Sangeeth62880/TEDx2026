"use client";

import { useState, type CSSProperties } from "react";
import { archiveCopy, type Edition, type Figure } from "@/content/content";
import { useSectionSelection } from "./use-section-selection";

function EditionGallery({ figures, enhanced }: { figures: Figure[]; enhanced: boolean }) {
  const [position, setPosition] = useState(0);
  const interactive = enhanced && figures.length > 1;
  const current = Math.min(position, figures.length - 1);

  function move(offset: number) {
    setPosition(index => (Math.min(index, figures.length - 1) + offset + figures.length) % figures.length);
  }

  return (
    <div className="edition-gallery">
      {figures.map(({ image, caption, credit }, index) => (
        <figure key={image.src} hidden={interactive && index !== current}>
          <div className="edition-frame"><img src={image.src} alt={image.alt} loading="lazy" decoding="async" /></div>
          {(caption || credit) && <figcaption>{caption}{credit && <span>{credit}</span>}</figcaption>}
        </figure>
      ))}
      {interactive && <div className="edition-controls">
        <button type="button" onClick={() => move(-1)}>{archiveCopy.previous}</button>
        <span aria-live="polite" aria-atomic="true">{current + 1} / {figures.length}</span>
        <button type="button" onClick={() => move(1)}>{archiveCopy.next}</button>
      </div>}
    </div>
  );
}

export function JourneyArchive({ editions }: { editions: (Edition & { figures: Figure[] })[] }) {
  const choices = editions.length > 1;
  const hasMedia = editions.some(edition => edition.figures.length > 0);
  const { active, choose, enhanced, animate } = useSectionSelection(editions, "edition");

  return (
    <ul className="journey-index" role="list" data-enhanced={choices && enhanced ? "" : undefined}
      data-media={hasMedia ? "" : undefined} style={{ "--edition-count": editions.length } as CSSProperties}>
      {editions.map(({ id, year, theme, description, archiveLink, figures }) => {
        const target = `edition-${id}`;
        const selected = id === active;
        const label = <><span className="edition-year">{year}</span><span>{theme}</span></>;
        return (
          <li key={id} role="listitem">
            <header className="edition-label">
              <h3 id={target}>{choices ? (
                <a href={`#${encodeURIComponent(target)}`} aria-expanded={enhanced ? selected : undefined}
                  aria-controls={`${target}-details`} onClick={event => choose(event, id)}>{label}</a>
              ) : label}</h3>
            </header>
            <article className="edition-panel" id={`${target}-details`} aria-labelledby={target}
              hidden={choices && enhanced && !selected} data-reveal={selected && animate ? "" : undefined}>
              {figures.length > 0 && <EditionGallery figures={figures} enhanced={enhanced} />}
              {description && <p>{description}</p>}
              {archiveLink && <a className="edition-archive-link" href={archiveLink.url}>{archiveLink.label}</a>}
            </article>
          </li>
        );
      })}
    </ul>
  );
}

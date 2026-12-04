"use client";

import { useEffect, useRef } from "react";
import { siteCopy, TODO, tba, type TeamMember } from "@/content/content";
import { canHoverWithMotion, motionPriority } from "@/lib/motion";
import { scrambleText } from "@/lib/scramble";
import { DustImage } from "./DustImage";
import styles from "./team.module.css";

function initials(name: string) {
  if (!name || name.startsWith(TODO)) return tba();
  const words = name.trim().split(/\s+/);
  return [words[0], ...words.slice(-1).filter(() => words.length > 1)]
    .map(word => Array.from(word)[0]).join("").toUpperCase();
}

export function Team({ members }: { members: TeamMember[] }) {
  const cancel = useRef<() => void>(undefined);
  useEffect(() => () => cancel.current?.(), []);
  return <section id="team" tabIndex={-1} className={styles.section} aria-labelledby="team-heading" data-hud-index="05" data-hud-name={siteCopy.observersName}>
    <h2 id="team-heading" className="label">{siteCopy.observers}</h2>
    <div className={styles.grid}>
      {members.map(({ name, role, photo }, i) => {
        const label = tba(name);
        return <figure key={i} data-cursor="media" data-cursor-label={siteCopy.resolve} onPointerEnter={event => {
          if (!name || name.startsWith(TODO) || event.pointerType === "touch" || !canHoverWithMotion()) return;
          cancel.current?.();
          cancel.current = scrambleText(event.currentTarget.querySelector("[data-name]")!, name, motionPriority.interaction);
        }} onPointerLeave={() => cancel.current?.()}>
          {photo ? <DustImage photo={photo} className={styles.portrait} imageProps={{ alt: photo.alt }} /> :
            <div className={styles.emptyPortrait} aria-label={label}>{initials(name)}</div>}
          <figcaption><span className={styles.sr}>{label}</span><span data-name data-tba={label === "TBA" || undefined} aria-hidden="true">{label}</span><small>{tba(role)}</small></figcaption>
        </figure>;
      })}
    </div>
  </section>;
}

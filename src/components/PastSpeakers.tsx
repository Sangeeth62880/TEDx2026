import { siteCopy, tba, type Edition } from "@/content/content";
import { DustImage } from "./DustImage";
import styles from "./speakers.module.css";

export function PastSpeakers({ edition }: { edition: Edition }) {
  return <section id="past-speakers" tabIndex={-1} className={styles.archive} aria-labelledby="past-speakers-heading"
    data-hud-index="05" data-hud-name={siteCopy.pastSpeakers}>
    <header className={styles.archiveHead}>
      <h2 id="past-speakers-heading" className={`display ${styles.archiveTitle}`}>{siteCopy.pastSpeakers}</h2>
      <p className={`label ${styles.edition}`}><strong>{edition.name}</strong><span>{tba(edition.date)}</span></p>
    </header>
    <ul className={styles.archiveGrid} role="list">
      {edition.speakers.map(speaker => <li key={speaker.name} className={styles.archiveCard}>
        {speaker.photo && <DustImage photo={speaker.photo} className={styles.archivePhoto} transition="static"
          imageProps={{ alt: "", sizes: "(max-width: 47.99rem) 27vw, (max-width: 63.99rem) 45vw, 30vw" }} />}
        <div className={styles.archiveCopy}>
          <h3>{tba(speaker.name)}</h3>
          <p className={`label ${styles.archiveRole}`}>{tba(speaker.role)}</p>
          <p>{tba(speaker.bio)}</p>
        </div>
      </li>)}
    </ul>
  </section>;
}

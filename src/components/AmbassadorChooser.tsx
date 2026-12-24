import { ambassadorTracks } from "@/lib/ambassadorTracks";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { PrimaryButton } from "./global/PrimaryButton";
import { SliceReveal } from "./global/TextEffects";
import styles from "./ambassador.module.css";

/** /ambassador only points to the two portals, so older links still lead somewhere. */
export function AmbassadorChooser() {
  return (
    <>
      <div className={styles.ground} aria-hidden="true" />
      <SiteHeader ambassador />
      <main className={styles.page}>
        <section id="ambassador" data-route-entry tabIndex={-1} className={styles.section} aria-labelledby="ambassador-title">
          <div className={`label ${styles.eyebrowRow}`}>
            <span>AMBASSADOR PROGRAM</span>
          </div>
          <SliceReveal as="h1" text="AMBASSADOR" id="ambassador-title" className={styles.title} />
          <div className={styles.contentWrap}>
            <div className={styles.trackGrid}>
              {Object.entries(ambassadorTracks).map(([track, { path, name, short, description }]) => (
                <article key={track} className={styles.trackCard}>
                  <div className={`label ${styles.trackMeta}`}>
                    <span className={styles.trackPrefix}>PREFIX: {track.toUpperCase()}</span>
                  </div>
                  <h2 className={`display ${styles.trackTitle}`}>{name}</h2>
                  <p className={styles.trackDesc}>{description}</p>
                  <div className={styles.trackAction}>
                    <PrimaryButton href={path} clientRoute>{`Open ${short} portal`}</PrimaryButton>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
        <SiteFooter ambassador />
      </main>
    </>
  );
}

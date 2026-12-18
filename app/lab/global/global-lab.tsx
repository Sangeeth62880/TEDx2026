"use client";

import { useState, useSyncExternalStore } from "react";
import { globalCopy, siteCopy } from "@/content/content";
import { GlobalMotion } from "@/components/global/GlobalMotion";
import { NavLink, TextLink } from "@/components/global/Links";
import { PrimaryButton } from "@/components/global/PrimaryButton";
import { Decrypt, SliceReveal, WordScrub, WrongLetter } from "@/components/global/TextEffects";
import { observer } from "@/lib/observer";
import { useScrollVelocity } from "@/lib/scroll";
import styles from "./lab.module.css";

const copy = globalCopy;
const { baseline, motion, drift } = copy.sections;

function ObserverReadout() {
  const { x, y, u, v, vx, vy } = useSyncExternalStore(observer.subscribe, observer.getSnapshot, observer.getServerSnapshot);
  return (
    <span data-observer-readout data-u={u.toFixed(3)} data-v={v.toFixed(3)} data-vx={vx.toFixed(2)} data-vy={vy.toFixed(2)}>
      {copy.x} <span data-x>{String(Math.round(x)).padStart(4, "0")}</span>{" "}
      {copy.y} <span data-y>{String(Math.round(y)).padStart(4, "0")}</span>
    </span>
  );
}

function Velocity() {
  const speed = Math.round(useScrollVelocity());
  return <span data-scroll-velocity>{copy.velocity} <span>{speed}</span> {copy.pixelsPerSecond}</span>;
}

function DecryptTest() {
  const [run, setRun] = useState(0);
  return (
    <div className={styles.decrypt}>
      <h3 className="label" id="decrypt-heading">{copy.decrypt}</h3>
      <Decrypt text={copy.decrypted} run={run} />
      <button type="button" className={`label ${styles.replay}`} data-cursor="link" aria-describedby="decrypt-heading" onClick={() => setRun((count) => count + 1)}>
        {copy.replay}
      </button>
    </div>
  );
}

export function GlobalLab() {
  return (
    <GlobalMotion firstSection={baseline}>
      <main className={styles.lab}>
        <section id="baseline" className={styles.baseline} data-hud-index={baseline.index} data-hud-name={baseline.name} tabIndex={-1}>
          <header className={styles.header}>
            <h1 className={`display ${styles.title}`}>{copy.title}</h1>
            <div className={`label ${styles.readout}`}><Velocity /></div>
          </header>
          <div className={styles.composition}>
            <div className={styles.controls}>
              <h2 className="label">{copy.controls}</h2>
              <div className={styles.primaryRow}>
                <PrimaryButton>{siteCopy.button}</PrimaryButton>
              </div>
              <div className={styles.linkRow}>
                <TextLink href="#motion">{copy.scrollToMotion}</TextLink>
              </div>
              <nav className={styles.nav} aria-label={copy.navigation}>
                <NavLink href="#baseline" index={baseline.index} active>{baseline.name}</NavLink>
                <NavLink href="#motion" index={motion.index}>{motion.name}</NavLink>
              </nav>
            </div>
            <figure className={styles.media}>
              <div className={styles.target} data-cursor="media" data-cursor-label={copy.resolve} aria-hidden="true">
                {Array.from({ length: 15 }, (_, index) => <span key={index} />)}
              </div>
              <figcaption className={`label ${styles.caption}`}>
                <span>{copy.media}</span>
                <ObserverReadout />
              </figcaption>
            </figure>
          </div>
        </section>

        <section id="motion" className={styles.motion} data-hud-index={motion.index} data-hud-name={motion.name} tabIndex={-1}>
          <SliceReveal text={copy.slice} className={styles.specimenTitle} />
          <div className={styles.reading}>
            <h3 className="label">{copy.scrub}</h3>
            <WordScrub text={copy.scrubSample} className={styles.specimenText} />
          </div>
          <DecryptTest />
        </section>

        <section id="register" className={styles.register} data-hud-index={drift.index} data-hud-name={drift.name} tabIndex={-1}>
          <WrongLetter text={copy.drift} className={styles.specimenTitle} />
        </section>
      </main>
    </GlobalMotion>
  );
}

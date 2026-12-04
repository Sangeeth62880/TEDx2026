"use client";

import { useEffect, useState, type PointerEvent, type CSSProperties } from "react";
import { content, siteCopy } from "@/content/content";
import { useReducedMotion } from "@/lib/motion";
import { baselineMedia } from "@/lib/baseline";
import { baselineAnomalyCell, lattice, latticeGrid } from "@/gl/targets";
import { AboutPlate } from "./AboutPlate";
import { Journey } from "./Journey";
import { Hud } from "./global/Hud";
import { WordScrub } from "./global/TextEffects";
import styles from "../../app/foundation.module.css";

function anomalyPosition(mobile: boolean) {
  const { cols, rows } = latticeGrid(mobile);
  const { col, row, offset } = baselineAnomalyCell(cols, rows);
  return {
    [mobile ? "--cross-x-mobile" : "--cross-x"]: `calc(${(col + .5) / cols * 100}% + ${offset}px)`,
    [mobile ? "--cross-y-mobile" : "--cross-y"]: `calc(${(row + .5) / rows * 100}% + ${offset}px)`,
  } as CSSProperties;
}

function StaticLattice({ mobile }: { mobile: boolean }) {
  const { cols, rows } = latticeGrid(mobile);
  const { col, row } = baselineAnomalyCell(cols, rows);
  const width = mobile ? 350 : 500;
  const height = mobile ? 220 : 315;
  const points = lattice(cols, rows, { width, height }, "centers");
  let path = "";
  for (let i = 0; i < points.length / 3; i++) {
    if (i === row * cols + col) continue;
    const x = points[i * 3] + width / 2, y = points[i * 3 + 1] + height / 2;
    path += `M${x - 2.5},${y}h5M${x},${y - 2.5}v5`;
  }
  return <svg aria-hidden="true" className={mobile ? styles.staticMobile : styles.staticDesktop} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
    <path d={path} fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" />
  </svg>;
}

export function About() {
  const [found, setFound] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (found) document.documentElement.dataset.anomalyFound = "true";
    return () => { delete document.documentElement.dataset.anomalyFound; };
  }, [found]);

  function discover(event: PointerEvent<HTMLDivElement>) {
    if (found || reduced || event.pointerType === "touch" || matchMedia(baselineMedia).matches) return;
    if (document.getElementById("hero")!.getBoundingClientRect().bottom > 4) return;
    const hit = event.currentTarget.querySelector("button")!.getBoundingClientRect();
    if (Math.hypot(event.clientX - hit.left - hit.width / 2, event.clientY - hit.top - hit.height / 2) <= 14) setFound(true);
  }

  return <>
    <section id="about" className={styles.aboutRunway} tabIndex={-1} aria-labelledby="about-heading" data-hud-index="02" data-hud-name={siteCopy.baselineName} data-hud-reveal>
      <div className={styles.about} data-about-pin>
        <h2 id="about-heading" className="label">{siteCopy.baseline}</h2>
        <div className={styles.aboutCopy}>
          <WordScrub className={`display ${styles.statement}`} text={content.about.statement} steppedExit />
          <ul className={`label ${styles.facts}`}>
            {siteCopy.aboutFacts.map(fact => <li key={fact}>{fact}</li>)}
          </ul>
        </div>
        <div id="baseline-field" className={styles.baselineField} onPointerMove={discover}
          style={{ ...anomalyPosition(false), ...anomalyPosition(true) }}>
          <StaticLattice mobile={false} />
          <StaticLattice mobile />
          <AboutPlate />
          <AboutPlate mobileIndex={0} />
          <div className={styles.anomalyTarget}>
            <button type="button" aria-label={siteCopy.baselineAnomaly} aria-pressed={found} onClick={() => setFound(true)}>
              <span aria-hidden="true">+</span>
            </button>
            {found && <span role="status" className={`label ${styles.anomalyLabel}`}>{siteCopy.anomalyFound}</span>}
          </div>
        </div>
      </div>
      <div className={styles.mobilePlates}>
        {content.editions.slice(1).map((edition, index) => <AboutPlate key={edition.year} mobileIndex={index + 1} />)}
      </div>
    </section>
    <Journey />
    <Hud firstSection={{ index: "01", name: siteCopy.subject }} found={found ? siteCopy.foundCount : undefined} />
  </>;
}

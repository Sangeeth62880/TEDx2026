"use client";

import { useId, useState, type CSSProperties } from "react";
import { content, labCopy, siteCopy } from "@/content/content";
import styles from "../lab.module.css";

type FontChoice = {
  id: string;
  name: string;
  font: string;
  widths?: readonly [number, number];
  heroSize?: string;
};

function FontPicker({
  label,
  options,
  index,
  onChange,
}: {
  label: string;
  options: FontChoice[];
  index: number;
  onChange: (index: number) => void;
}) {
  const id = useId();
  return (
    <div className={styles.picker}>
      <label className="label" htmlFor={id}>{label}</label>
      <select id={id} value={options[index].id} onChange={(event) => onChange(event.target.selectedIndex)}>
        {options.map(({ id, name }) => (
          <option key={id} value={id}>{name}</option>
        ))}
      </select>
    </div>
  );
}

export function TypeLab({
  displays,
  bodies,
  monos,
}: {
  displays: FontChoice[];
  bodies: FontChoice[];
  monos: FontChoice[];
}) {
  const [displayIndex, setDisplayIndex] = useState(0);
  const [bodyIndex, setBodyIndex] = useState(0);
  const [monoIndex, setMonoIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const display = displays[displayIndex];
  const width = display.widths?.[expanded ? 1 : 0] ?? 100;
  const specimenFonts = {
    "--specimen-display": display.font,
    "--specimen-body": bodies[bodyIndex].font,
    "--specimen-mono": monos[monoIndex].font,
    "--display-width": width,
    "--specimen-hero-size": display.heroSize,
  } as CSSProperties;

  return (
    <main className={styles.lab}>
      <header className={styles.header}>
        <h1 className={`display ${styles.labTitle}`}>{labCopy.typeTitle}</h1>
      </header>
      <div className={styles.controls}>
        <FontPicker label={labCopy.display} options={displays} index={displayIndex} onChange={(index) => {
          setDisplayIndex(index);
          setExpanded(false);
        }} />
        <FontPicker label={labCopy.body} options={bodies} index={bodyIndex} onChange={setBodyIndex} />
        <FontPicker label={labCopy.mono} options={monos} index={monoIndex} onChange={setMonoIndex} />
        <button
          type="button"
          className={`label ${styles.widthToggle}`}
          disabled={!display.widths}
          aria-pressed={expanded}
          onClick={() => setExpanded((current) => !current)}
        >
          <span>{display.widths ? labCopy.widthTest : labCopy.widthUnavailable}</span>
          {display.widths && <span aria-hidden="true">{width}%</span>}
        </button>
      </div>
      <div className={styles.specimen} key={display.id} style={specimenFonts}>
        <section className={styles.measure} aria-labelledby="specimen-heading">
          <div className={`label ${styles.metadata}`}>
            <span>{siteCopy.subject}</span>
            <span>{siteCopy.date} {content.event.date}</span>
          </div>
          <h2 className={`display ${styles.heroSample}`} id="specimen-heading">{content.event.title}</h2>
          <div className={styles.ruler} aria-hidden="true">
            {Array.from({ length: 13 }, (_, index) => <span key={index} />)}
          </div>
        </section>
        <section className={styles.reading} aria-labelledby="section-specimen">
          <div>
            <p className={`label ${styles.sectionLabel}`}>{siteCopy.baseline}</p>
            <h2 className={`display ${styles.sectionSample}`} id="section-specimen">{siteCopy.about}</h2>
          </div>
          <div className={styles.copySample}>
            <p>{content.about.statement}</p>
            <span className={`label ${styles.buttonSample}`}>{siteCopy.button}</span>
          </div>
        </section>
      </div>
    </main>
  );
}

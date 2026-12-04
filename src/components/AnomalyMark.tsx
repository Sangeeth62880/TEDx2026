"use client";

import { useState } from "react";
import { siteCopy } from "@/content/content";
import { anomalyMarks, discoverAnomaly, useDiscoveries, type AnomalyMark as Mark } from "@/lib/anomalyHunt";
import { hasFinePointer } from "@/lib/motion";
import { Corners } from "./global/Cursor";
import styles from "./global/global.module.css";

export function AnomalyMark({ mark, label, className = "", labelClass = "" }: {
  mark: Mark; label: string; className?: string; labelClass?: string;
}) {
  const found = Boolean(useDiscoveries() & anomalyMarks[mark]);
  const [announced, setAnnounced] = useState(false);

  function discover() {
    if (discoverAnomaly(mark)) setAnnounced(true);
  }

  return <>
    <button type="button" className={`${styles.huntMark} ${className}`} aria-label={label} aria-pressed={found}
      data-hunt={mark} onPointerMove={event => {
        if (found || event.pointerType === "touch" || !hasFinePointer()) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (Math.hypot(event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2) <= 14) discover();
      }} onClick={discover}>
      <span aria-hidden="true">+</span><b className={styles.focusCorners} aria-hidden="true"><Corners /></b>
    </button>
    {announced && <span role="status" className={`label ${labelClass}`}>{siteCopy.anomalyFound}</span>}
  </>;
}

export function HuntCounter() {
  const discoveries = useDiscoveries();
  const count = Object.values(anomalyMarks).filter(bit => discoveries & bit).length;
  return count > 0 && <p className={`label ${styles.hudFound}`} data-hunt-count="" role="status">
    {count === 3 ? siteCopy.allAnomaliesFound : `${siteCopy.anomalies} ${count}/3`}
  </p>;
}

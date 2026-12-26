"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { artwork, content, tba } from "@/content/content";
import { useReducedMotion } from "@/lib/motion";
import { scrambleText } from "@/lib/scramble";
import { motionPriority } from "@/lib/motion";
import { eventDate } from "@/lib/site";
import type { BackendRegistrationState } from "@/lib/ticketsBackend";
import { useSite } from "./SiteProvider";
import styles from "./tickets.module.css";

type TicketPassProps = {
  state: BackendRegistrationState | "loading" | "submitted" | "error";
  eventName: string;
  ticketName: string;
  ticketPrice: string;
  attendees: number;
  fullName: string;
  institution: string;
  utr: string;
};

const RESOLUTION_STEPS = [32, 24, 16, 12, 8, 4, 2, 1];

export function TicketPass({
  state,
  eventName,
  ticketName,
  ticketPrice,
  attendees,
  fullName,
  institution,
  utr,
}: TicketPassProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nameRef = useRef<HTMLSpanElement>(null);
  const accessRef = useRef<HTMLSpanElement>(null);
  const [resolved, setResolved] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.src = artwork.hero.portrait;

    const drawQuantized = (pixelSize: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const offW = Math.max(1, Math.floor(w / pixelSize));
      const offH = Math.max(1, Math.floor(h / pixelSize));
      const off = document.createElement("canvas");
      off.width = offW;
      off.height = offH;
      const octx = off.getContext("2d");
      if (!octx) return;

      const scale = Math.max(offW / img.naturalWidth, offH / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      octx.drawImage(img, (offW - dw) / 2, (offH - dh) * 0.16, dw, dh);

      const imageData = octx.getImageData(0, 0, offW, offH);
      const d = imageData.data;
      for (let i = 0; i < d.length; i += 4) {
        const lum = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
        // ANOMALY duotone ramp: #151317 -> #4A0A0D -> #E02D2D -> #EDECE7
        if (lum < 0.28) {
          d[i] = 21; d[i + 1] = 19; d[i + 2] = 23;
        } else if (lum < 0.55) {
          const t = (lum - 0.28) / 0.27;
          d[i] = Math.round(74 + t * (224 - 74));
          d[i + 1] = Math.round(10 + t * (45 - 10));
          d[i + 2] = Math.round(13 + t * (45 - 13));
        } else {
          const t = (lum - 0.55) / 0.45;
          d[i] = Math.round(224 + t * (237 - 224));
          d[i + 1] = Math.round(45 + t * (236 - 45));
          d[i + 2] = Math.round(45 + t * (231 - 45));
        }
      }
      octx.putImageData(imageData, 0, 0);

      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(off, 0, 0, offW, offH, 0, 0, w, h);
    };

    img.onload = () => {
      if (cancelled) return;
      if (reduced) {
        drawQuantized(1);
        return;
      }
      let step = 0;
      const tick = () => {
        if (cancelled) return;
        drawQuantized(RESOLUTION_STEPS[step]);
        step++;
        if (step < RESOLUTION_STEPS.length) {
          timer = setTimeout(tick, 75);
        }
      };
      tick();
    };

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [reduced]);

  function resolvePass(active: boolean) {
    setResolved(active);
    if (reduced) return;
    if (active && !fullName.trim() && nameRef.current) {
      scrambleText(nameRef.current, "ATTENDEE PASS", motionPriority.interaction);
    }
    if (active && !institution.trim() && accessRef.current) {
      scrambleText(accessRef.current, "GENERAL ADMISSION", motionPriority.interaction);
    }
  }

  const displayName = fullName.trim()
    ? fullName.trim().toUpperCase()
    : resolved
      ? "ATTENDEE PASS"
      : "████████████";

  const displayOrg = institution.trim()
    ? institution.trim().toUpperCase()
    : resolved
      ? "GENERAL ADMISSION"
      : "██████████";

  const displaySerial = utr.trim().length >= 4
    ? `UTR-${utr.trim().slice(-6).padStart(6, "0")}`
    : "ID-████-████";

  const statusLabel =
    state === "submitted"
      ? "SUBMITTED"
      : state === "open"
        ? "OPEN"
        : state === "soon"
          ? "SOON"
          : state === "closed"
            ? "CLOSED"
            : state === "error"
              ? "OFFLINE"
              : "SYNCING";

  const { event } = useSite();
  const displayDate = tba(eventDate(event));
  const displayVenue = tba(event.venue.name);

  return (
    <aside
      className={styles.pass}
      data-pass-state={state}
      onClick={() => resolvePass(!resolved)}
      aria-label="Event pass preview"
    >
      <div className={styles.passScanline} aria-hidden="true" />
      <header className={styles.passHeader}>
        <Image {...artwork.logo} className={styles.passLogo} unoptimized />
        <span className="label">{content.event.title}</span>
      </header>

      <div className={styles.passPortrait}>
        <canvas ref={canvasRef} width={320} height={220} aria-hidden="true" />
        <span className={`label ${styles.passStatus}`} data-status={state}>
          {statusLabel}
        </span>
      </div>

      <dl className={`label ${styles.passFields}`}>
        <div>
          <dt>NAME</dt>
          <dd><span ref={nameRef}>{displayName}</span></dd>
        </div>
        <div>
          <dt>INSTITUTION</dt>
          <dd><span ref={accessRef}>{displayOrg}</span></dd>
        </div>
        <div className={styles.passRowTwo}>
          <div>
            <dt>EVENT</dt>
            <dd>{eventName}</dd>
          </div>
          <div>
            <dt>ADMISSION</dt>
            <dd>{ticketPrice}</dd>
          </div>
        </div>
        <div>
          <dt>TYPE</dt>
          <dd className={styles.passType}>
            <span>{ticketName}</span>
            {attendees > 1 && <span>ADMITS {attendees}</span>}
          </dd>
        </div>
        <div>
          <dt>DATE</dt>
          <dd>{displayDate}</dd>
        </div>
        <div>
          <dt>VENUE</dt>
          <dd>{displayVenue}</dd>
        </div>
      </dl>

      <footer className={styles.passFooter}>
        <div className={styles.barcode} aria-hidden="true" />
        <span className="label">{displaySerial}</span>
      </footer>
    </aside>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { content, siteCopy, tba, type Speaker } from "@/content/content";
import { clampUnit } from "@/lib/baseline";
import { documentBox } from "@/lib/documentBox";
import { claimAnomaly, hasFinePointer, motionPriority, useReducedMotion } from "@/lib/motion";
import { subjectsTransition } from "@/lib/subjectsTransition";
import styles from "./speakers.module.css";

const WATERMARK_COUNT = 10;
const AUTO_ADVANCE_MS = 5500;
const SWIPE_THRESHOLD_PX = 45;
const DRAG_PIXELS_PER_CARD = 240;

const sourceSet = (base: string, format: string) =>
  [640, 1280, 2000].map(width => `${base}-${width}.${format} ${width}w`).join(", ");

function getContinuousSlotMetrics(index: number, displayPos: number, total: number) {
  if (total <= 0) {
    return { offset: 0, abs: 0, opacity: 1, brightness: 1, zIndex: 100, offStage: false };
  }
  let offset = (index - displayPos) % total;
  if (offset > total / 2) offset -= total;
  if (offset <= -total / 2) offset += total;
  const abs = Math.abs(offset);
  const opacity = abs <= 2 ? 1 - abs * 0.18 : Math.max(0, 1 - (abs - 2) / 0.75) * 0.64;
  const brightness = Math.max(0.45, 1 - abs * 0.21);
  const zIndex = abs >= 2.7 ? 0 : Math.round(100 - abs * 20);
  const offStage = abs >= 2.65;
  return { offset, abs, opacity, brightness, zIndex, offStage };
}

function splitVoicesHeading(heading: string) {
  const match = heading.match(/^(.*?)([’']\d{2})$/);
  if (!match) return { prefix: heading, accent: "" };
  return { prefix: match[1], accent: match[2] };
}

function ChevronIcon({ direction }: { direction: "prev" | "next" }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {direction === "prev" ? <polyline points="15 18 9 12 15 6" /> : <polyline points="9 18 15 12 9 6" />}
    </svg>
  );
}

function MarqueeGroup({ hidden }: { hidden?: boolean }) {
  return (
    <div className={styles.marqueeGroup} aria-hidden={hidden || undefined}>
      {[0, 1, 2].map(item => (
        <span key={item} className={styles.marqueePhrase}>
          <span>
            <span className={styles.marqueeRed}>TED</span>
            <span className={styles.marqueeX}>x</span>
            CUSAT
          </span>
          <span className={styles.marqueeSep}>&lt;</span>
          <span>6th Edition</span>
          <span className={styles.marqueeSep}>&lt;</span>
          <span>SPEAKERS &bull; STORIES &bull; IMPACT</span>
          <span className={styles.marqueeSep}>&lt;</span>
        </span>
      ))}
    </div>
  );
}

export function Speakers({
  speakers,
  heading = "Voices of ’26",
  label = content.pendingArchive.speakers.label,
}: {
  speakers: Speaker[];
  heading?: string;
  label?: string;
}) {
  const root = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const slotRefs = useRef<(HTMLLIElement | null)[]>([]);
  const animRef = useRef({ value: 0 });
  const dragStartX = useRef<number | null>(null);
  const dragStartPos = useRef(0);
  const dragDeltaX = useRef(0);
  const suppressClick = useRef(false);
  const tiltTargets = useRef<Record<number, { rx: number; ry: number }>>({});
  const tiltCurrent = useRef<Record<number, { rx: number; ry: number }>>({});
  const tiltRaf = useRef<number | undefined>(undefined);

  const reduced = useReducedMotion();
  const sourceSpeakers = speakers.length > 0 ? speakers : content.pendingArchive.speakers.entries;
  const entries = useMemo(() => sourceSpeakers.filter(speaker => !speaker.hidden), [sourceSpeakers]);
  const total = entries.length;

  const [targetStep, setTargetStep] = useState(0);
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);

  const safeActive = total > 0 ? ((targetStep % total) + total) % total : 0;

  // Compute initial SSR/first-paint styles once so React never overwrites GSAP's continuous inline values.
  const initialSlotStyles = useMemo(
    () =>
      entries.map((_, i) => {
        const m = getContinuousSlotMetrics(i, 0, total);
        return {
          "--offset": m.offset.toFixed(4),
          "--abs": m.abs.toFixed(4),
          "--slot-opacity": m.opacity.toFixed(4),
          "--slot-brightness": m.brightness.toFixed(4),
          zIndex: m.zIndex,
        } as CSSProperties;
      }),
    [entries, total],
  );

  const applyCarouselFrame = useCallback(
    (displayPos: number) => {
      for (let i = 0; i < total; i++) {
        const slot = slotRefs.current[i];
        if (!slot) continue;
        const m = getContinuousSlotMetrics(i, displayPos, total);
        slot.style.setProperty("--offset", m.offset.toFixed(4));
        slot.style.setProperty("--abs", m.abs.toFixed(4));
        slot.style.setProperty("--slot-opacity", m.opacity.toFixed(4));
        slot.style.setProperty("--slot-brightness", m.brightness.toFixed(4));
        slot.style.zIndex = String(m.zIndex);
        slot.toggleAttribute("data-offstage", m.offStage);
      }
    },
    [total],
  );

  const prev = useCallback(() => {
    if (total <= 1) return;
    setTargetStep(current => current - 1);
  }, [total]);

  const next = useCallback(() => {
    if (total <= 1) return;
    setTargetStep(current => current + 1);
  }, [total]);

  const goTo = useCallback(
    (index: number) => {
      if (total <= 0) return;
      setTargetStep(current => {
        const currentIndex = ((current % total) + total) % total;
        let delta = index - currentIndex;
        if (delta > total / 2) delta -= total;
        if (delta < -total / 2) delta += total;
        return current + delta;
      });
    },
    [total],
  );

  const toggleFlip = useCallback((index: number) => {
    setFlipped(current => ({ ...current, [index]: !current[index] }));
  }, []);

  const scheduleTiltLoop = useCallback(() => {
    if (tiltRaf.current !== undefined) return;
    const step = () => {
      let active = false;
      for (const key of Object.keys(tiltTargets.current)) {
        const index = Number(key);
        const target = tiltTargets.current[index];
        const current = (tiltCurrent.current[index] ??= { rx: 0, ry: 0 });
        current.rx += (target.rx - current.rx) * 0.08;
        current.ry += (target.ry - current.ry) * 0.08;
        const slot = slotRefs.current[index];
        if (slot) {
          slot.style.setProperty("--rx", `${current.rx.toFixed(2)}deg`);
          slot.style.setProperty("--ry", `${current.ry.toFixed(2)}deg`);
        }
        if (Math.abs(target.rx - current.rx) > 0.02 || Math.abs(target.ry - current.ry) > 0.02) {
          active = true;
        } else {
          current.rx = target.rx;
          current.ry = target.ry;
          if (slot) {
            slot.style.setProperty("--rx", `${current.rx}deg`);
            slot.style.setProperty("--ry", `${current.ry}deg`);
          }
          if (target.rx === 0 && target.ry === 0) {
            delete tiltTargets.current[index];
          }
        }
      }
      if (active) {
        tiltRaf.current = window.requestAnimationFrame(step);
      } else {
        tiltRaf.current = undefined;
      }
    };
    tiltRaf.current = window.requestAnimationFrame(step);
  }, []);

  useEffect(() => {
    return () => {
      if (tiltRaf.current !== undefined) window.cancelAnimationFrame(tiltRaf.current);
    };
  }, []);

  useEffect(() => {
    if (reduced) {
      animRef.current.value = targetStep;
      applyCarouselFrame(targetStep);
      return;
    }
    const distance = Math.abs(targetStep - animRef.current.value);
    const duration = Math.min(1.85, 1.15 + Math.max(0, distance - 1) * 0.3);
    const tween = gsap.to(animRef.current, {
      value: targetStep,
      duration,
      ease: "power2.inOut",
      overwrite: true,
      onUpdate: () => applyCarouselFrame(animRef.current.value),
    });
    return () => {
      tween.kill();
    };
  }, [applyCarouselFrame, reduced, targetStep]);

  useEffect(() => {
    const section = root.current;
    if (!section) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.2 },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || paused || !inView || total <= 1) return;
    const timer = window.setInterval(() => {
      setTargetStep(current => current + 1);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [inView, paused, reduced, total]);

  useEffect(() => {
    if (reduced) return;
    const section = root.current!;
    const title = headingRef.current;
    if (!title) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        title,
        { clipPath: "polygon(50% 0%, 50% 0%, 50% 100%, 50% 100%)", scale: 1.25, opacity: 0 },
        {
          clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
          scale: 1,
          opacity: 1,
          duration: 0.85,
          ease: "power3.out",
          clearProps: "clipPath,transform,opacity",
          scrollTrigger: { trigger: section, start: "top 85%", once: true },
        },
      );
    }, section);
    return () => ctx.revert();
  }, [reduced]);

  useEffect(() => {
    if (reduced) return;
    const section = root.current!;
    const frames = [...document.querySelectorAll<HTMLElement>("#journey [data-frame]")];
    const archiveEl = document.getElementById("journey");
    if (!archiveEl) return;
    const archive: HTMLElement = archiveEl;
    const sectionBox = documentBox(section);
    const measure = () => { sectionBox.measure(); };
    ScrollTrigger.addEventListener("refresh", measure);
    let last = -1;
    let interrupted = false;
    let release: (() => void) | undefined;
    function settle() { release?.(); release = undefined; }
    function interrupt() { interrupted = true; settle(); }
    function scrub() {
      const measured = subjectsTransition(sectionBox.read().top);
      if (measured === 0 || measured === 1) { settle(); interrupted = false; }
      else if (!release && !interrupted) {
        release = claimAnomaly(motionPriority.reveal, interrupt);
        interrupted = !release;
      }
      const progress = interrupted ? 1 : measured;
      section.toggleAttribute("data-transition-interrupted", interrupted);
      if (progress === last) return;
      last = progress;
      const wipe = clampUnit((progress - 0.24) / 0.76);
      section.style.setProperty("--wipe", String(wipe));
      archive.style.setProperty("--ruler-opacity", String(1 - clampUnit((progress - 0.12) / 0.65)));
      frames.forEach((frame, i) => {
        const collapse = clampUnit((progress - i * 0.024) / 0.57);
        frame.style.setProperty("--exit-width", String(1 - collapse * 0.98));
        if (collapse > 0.1 && collapse < 1) {
          const width = 10 * (1 - clampUnit((collapse - 0.1) / 0.7) * 0.98);
          const points = Array.from({ length: 5 }, (_, band) => {
            const center = 10 + band * 20;
            return `${center - width}% 0%, ${center - width}% 100%, ${center + width}% 100%, ${center + width}% 0%`;
          });
          frame.style.clipPath = `polygon(${points.join(",")})`;
        } else frame.style.clipPath = "";
        frame.style.setProperty("--exit-y", collapse * collapse * 150 + "px");
        frame.style.setProperty("--exit-opacity", String(1 - clampUnit((collapse - 0.56) / 0.44)));
      });
    }
    gsap.ticker.add(scrub);
    scrub();
    return () => {
      gsap.ticker.remove(scrub);
      ScrollTrigger.removeEventListener("refresh", measure);
      settle();
      section.removeAttribute("data-transition-interrupted");
      section.style.removeProperty("--wipe");
      archive.style.removeProperty("--ruler-opacity");
      frames.forEach(frame => {
        frame.style.clipPath = "";
        ["--exit-width", "--exit-y", "--exit-opacity"].forEach(property => frame.style.removeProperty(property));
      });
    };
  }, [reduced]);

  function onStagePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    gsap.killTweensOf(animRef.current);
    dragStartX.current = event.clientX;
    dragStartPos.current = animRef.current.value;
    dragDeltaX.current = 0;
    suppressClick.current = false;
  }

  function onStagePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (dragStartX.current === null) return;
    dragDeltaX.current = event.clientX - dragStartX.current;
    if (Math.abs(dragDeltaX.current) > 12) {
      suppressClick.current = true;
      if (!reduced) {
        const nextPos = dragStartPos.current - dragDeltaX.current / DRAG_PIXELS_PER_CARD;
        animRef.current.value = nextPos;
        applyCarouselFrame(nextPos);
      }
    }
  }

  function onStagePointerEnd() {
    if (dragStartX.current === null) return;
    const delta = dragDeltaX.current;
    dragStartX.current = null;
    dragDeltaX.current = 0;
    if (Math.abs(delta) >= SWIPE_THRESHOLD_PX) {
      if (reduced) {
        if (delta < 0) next();
        else prev();
      } else {
        const draggedSteps = -delta / DRAG_PIXELS_PER_CARD;
        const snapped =
          Math.abs(draggedSteps) >= 0.5
            ? Math.round(dragStartPos.current + draggedSteps)
            : dragStartPos.current + (delta < 0 ? 1 : -1);
        setTargetStep(snapped);
      }
    } else if (!reduced) {
      gsap.to(animRef.current, {
        value: targetStep,
        duration: 0.65,
        ease: "power2.out",
        overwrite: true,
        onUpdate: () => applyCarouselFrame(animRef.current.value),
      });
    }
  }

  function handleCardPointerMove(index: number, event: PointerEvent<HTMLButtonElement>) {
    if (reduced || event.pointerType === "touch" || !hasFinePointer()) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const nx = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2;
    const ny = ((event.clientY - bounds.top) / bounds.height - 0.5) * 2;
    tiltTargets.current[index] = {
      rx: Math.max(-1, Math.min(1, -ny)) * 6,
      ry: Math.max(-1, Math.min(1, nx)) * 6,
    };
    scheduleTiltLoop();
  }

  function handleCardPointerLeave(index: number) {
    if (reduced) return;
    tiltTargets.current[index] = { rx: 0, ry: 0 };
    scheduleTiltLoop();
  }

  const { prefix, accent } = splitVoicesHeading(heading);

  return (
    <section
      className={styles.section}
      ref={root}
      id="speakers"
      tabIndex={-1}
      aria-labelledby="speakers-heading"
      data-hud-index="04"
      data-hud-name={siteCopy.subjectsName}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
      }}
    >
      <div className={styles.glow} aria-hidden="true" />

      <div className={styles.watermarkLayer} aria-hidden="true">
        <div className={styles.watermarkStrip}>
          {Array.from({ length: WATERMARK_COUNT }, (_, i) => (
            <span key={i}>{accent || "’26"}</span>
          ))}
        </div>
      </div>

      <div className={styles.inner}>
        <div className={styles.headingWrap}>
          <h2 id="speakers-heading" ref={headingRef} className={styles.heading}>
            <span className={styles.sr}>{siteCopy.subjects} — </span>
            {prefix}
            {accent && <span className={styles.headingAccent}>{accent}</span>}
          </h2>
        </div>

        <div className={styles.subHeader}>
          <div className={styles.subTitles}>
            <span className={`label ${styles.subjectsTag}`}>{siteCopy.subjects}</span>
            <p className={styles.subHeading}>{label}</p>
          </div>
          <div className={styles.controls}>
            <button
              type="button"
              className={styles.arrowButton}
              data-direction="prev"
              data-cursor="link"
              aria-label="Previous speakers"
              onClick={prev}
            >
              <ChevronIcon direction="prev" />
            </button>
            <button
              type="button"
              className={styles.arrowButton}
              data-direction="next"
              data-cursor="link"
              aria-label="Next speakers"
              onClick={next}
            >
              <ChevronIcon direction="next" />
            </button>
          </div>
        </div>

        <div
          className={styles.carouselStage}
          onPointerDown={onStagePointerDown}
          onPointerMove={onStagePointerMove}
          onPointerUp={onStagePointerEnd}
          onPointerCancel={onStagePointerEnd}
        >
          <ol className={styles.stageList}>
            {entries.map((speaker, i) => {
              const isActive = i === safeActive;
              const isFlipped = Boolean(flipped[i]);
              const initialMetrics = getContinuousSlotMetrics(i, 0, total);
              const name = tba(speaker.name);
              const role = tba(speaker.role);
              const bio = tba(speaker.bio);

              return (
                <li
                  key={speaker.slug || speaker.name}
                  ref={node => { slotRefs.current[i] = node; }}
                  className={styles.cardSlot}
                  data-active={isActive ? "true" : undefined}
                  data-offstage={initialMetrics.offStage ? "true" : undefined}
                  style={initialSlotStyles[i]}
                >
                  <button
                    type="button"
                    className={`${styles.card} ${isFlipped ? styles.flipped : ""}`}
                    aria-pressed={isFlipped}
                    aria-label={
                      isActive
                        ? `${name}, ${role}. ${isFlipped ? "Show portrait" : "Show bio"}`
                        : `Select ${name}, ${role}`
                    }
                    tabIndex={0}
                    data-cursor="media"
                    data-cursor-label={isActive ? (isFlipped ? siteCopy.close : siteCopy.view) : siteCopy.view}
                    onPointerMove={event => handleCardPointerMove(i, event)}
                    onPointerLeave={() => handleCardPointerLeave(i)}
                    onClick={() => {
                      if (suppressClick.current) {
                        suppressClick.current = false;
                        return;
                      }
                      if (isActive) toggleFlip(i);
                      else goTo(i);
                    }}
                  >
                    <span className={styles.cardTilt}>
                      <span className={styles.cardInner}>
                        <span className={styles.cardFront}>
                          <span className={styles.cardTopBar} aria-hidden="true" />
                          <span className={styles.photoBox}>
                            {speaker.photo && (
                              <picture>
                                <source type="image/avif" sizes="260px" srcSet={sourceSet(speaker.photo.base, "avif")} />
                                <img
                                  src={`${speaker.photo.base}-640.webp`}
                                  srcSet={sourceSet(speaker.photo.base, "webp")}
                                  alt={speaker.photo.alt || name}
                                  width={speaker.photo.width}
                                  height={speaker.photo.height}
                                  loading="lazy"
                                  decoding="async"
                                  draggable={false}
                                />
                              </picture>
                            )}
                            <span className={styles.photoScrim} aria-hidden="true" />
                          </span>
                          <span className={styles.infoBox}>
                            <span className={styles.accentDash} aria-hidden="true" />
                            <span className={styles.speakerName}>{name}</span>
                            <span className={styles.speakerRole}>{role}</span>
                          </span>
                        </span>

                        <span className={styles.cardBack}>
                          <span className={styles.cardTopBar} aria-hidden="true" />
                          <span className={styles.backHeader}>
                            <span className={styles.accentDash} aria-hidden="true" />
                            <span className={styles.backTitle}>About</span>
                          </span>
                          <span className={styles.backRule} aria-hidden="true" />
                          <span className={styles.backBio}>{bio}</span>
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <div className={styles.dots} role="tablist" aria-label="Speakers pagination">
            {entries.map((speaker, i) => (
              <button
                key={speaker.slug || speaker.name}
                type="button"
                className={`${styles.dot} ${i === safeActive ? styles.dotActive : ""}`}
                data-cursor="link"
                aria-label={`Go to speaker ${i + 1}`}
                aria-current={i === safeActive ? "true" : undefined}
                onClick={() => goTo(i)}
              />
            ))}
          </div>
        </div>
      </div>

      <div className={styles.marqueeWrap}>
        <div className={styles.marqueeTrack}>
          <MarqueeGroup />
          <MarqueeGroup hidden />
        </div>
      </div>
    </section>
  );
}

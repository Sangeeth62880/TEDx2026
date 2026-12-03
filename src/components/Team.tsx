"use client";

import { nextFrame } from "@/lib/scroll";

import { useEffect, useRef } from "react";
import { siteCopy, TODO, tba, type TeamMember } from "@/content/content";
import { canHoverWithMotion, hasActiveAnomaly, hasFinePointer, motionPriority, useReducedMotion } from "@/lib/motion";
import { getQuality } from "@/lib/performance";
import { documentBox } from "@/lib/documentBox";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { observer } from "@/lib/observer";
import { scrambleText } from "@/lib/scramble";
import styles from "./team.module.css";

function initialsImage(name: string) {
  const words = name.trim().split(/\s+/);
  const initials = name && !name.startsWith(TODO) ? [words[0], ...words.slice(-1).filter(() => words.length > 1)]
    .map(word => Array.from(word)[0]).join("").toUpperCase() : tba();
  const safe = initials.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  return "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500" decoding="async"><text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" font-family="monospace" font-size="60" fill="#8c8a86">${safe}</text></svg>`);
}

export function Team({ members }: { members: TeamMember[] }) {
  const grid = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  const cancel = useRef<() => void>(undefined);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!members.some(({ photo }) => photo && photo !== TODO) || reduced || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = grid.current!;
    const canvas = surface.current!;
    const images = Array.from(root.querySelectorAll("img"));
    let stopped = false, visible = false, dirty = true;
    let frame: (() => void) | undefined;
    let lens: ReturnType<typeof import("@/gl/TeamLens").createTeamLens>;
    let boxes: DOMRect[] = [];
    const gridBox = documentBox(root);
    let idle: number | undefined;
    let previousFrame = "";
    let previousLens: { x: number; y: number; gridX: number; gridY: number } | undefined;
    const revealed = images.map(() => Infinity);
    const measure = () => { gridBox.measure(); dirty = true; schedule(); };
    const resize = new ResizeObserver(measure);
    ScrollTrigger.addEventListener("refresh", measure);
    resize.observe(root);
    images.forEach(image => resize.observe(image));
    function schedule() {
      if (!stopped && lens && visible && !document.hidden && !frame) frame = nextFrame(draw);
    }
    function draw(now: number) {
      frame = undefined;
      if (!visible || document.hidden || !lens) return;
      if (!getQuality().sections) { canvas.hidden = true; return; }
      canvas.hidden = false;
      const bounds = gridBox.read();
      const otherEffect = hasActiveAnomaly() || Boolean(document.querySelector("#store[data-scanning]"));
      if (otherEffect) {
        canvas.style.transform = `translateY(${Math.max(0, -bounds.top)}px)`;
        // Retain the last frame so a neighboring transition cannot hard-cut the atlas.
        if (bounds.bottom > 0 && bounds.top < innerHeight) schedule();
        return;
      }
      if (dirty) {
        previousFrame = "";
        previousLens = undefined;
        boxes = images.map(image => {
          const b = image.getBoundingClientRect();
          return new DOMRect(b.x - bounds.left, b.y - bounds.top, b.width, b.height);
        });
        dirty = false;
      }
      const offset = Math.max(0, -bounds.top);
      const height = Math.ceil(Math.min(bounds.height, innerHeight));
      const width = Math.ceil(bounds.width);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      const p = observer.getPointer(), point = observer.getSnapshot();
      const fine = hasFinePointer();
      const observing = fine && p.active && p.type !== "touch" && p.x >= bounds.left && p.x < bounds.right && p.y >= bounds.top && p.y < bounds.bottom;
      const t = Math.min(1, Math.max(0, (innerHeight - bounds.top) / (innerHeight * .5)));
      if (fine) {
        // A settled lens needs no further GPU submissions until the observer
        // or grid moves. Idle breathing is slow enough to sample at 12 Hz.
        const state = [bounds.left, bounds.top, width, height, innerHeight, observing,
          observing ? point.x : Math.floor(now * .012), observing ? point.y : 0].join("/");
        if (state === previousFrame) { schedule(); return; }
        previousFrame = state;
      } else previousFrame = "";
      canvas.style.transform = `translateY(${offset}px)`;
      const x = point.x - bounds.left, y = point.y - bounds.top - offset;
      // Between two focused frames the periphery is already at 40px. Keep it
      // in the same drawing buffer and repaint only the moving lens footprint.
      let damage: DOMRect | undefined;
      if (observing && t === 1 && previousLens && previousLens.gridX === bounds.left && previousLens.gridY === bounds.top) {
        const radius = Math.ceil(Math.max(48, boxes[0].width * .48) * 2.3) + 2;
        const left = Math.floor(Math.min(x, previousLens.x)) - radius;
        const top = Math.floor(Math.min(y, previousLens.y)) - radius;
        damage = new DOMRect(left, top, Math.ceil(Math.max(x, previousLens.x)) + radius - left,
          Math.ceil(Math.max(y, previousLens.y)) + radius - top);
      }
      previousLens = observing && t === 1 ? { x, y, gridX: bounds.left, gridY: bounds.top } : undefined;
      lens.begin(width, height, x, y, observing, fine ? t*t*(3-2*t) : 1, damage);
      const onScreen = bounds.top < innerHeight && bounds.bottom > 0;
      let animating = fine && onScreen;
      boxes.forEach((b, i) => {
        const y = b.y - offset;
        if (y + b.height <= 0 || y >= height || (!fine && bounds.top + b.y >= innerHeight)) return;
        if (damage && (b.right < damage.left || b.left > damage.right || y + b.height < damage.top || y > damage.bottom)) return;
        let size = 28 + 4 * Math.sin(now * .00065 + i * 2.4);
        if (!fine) {
          if (revealed[i] === Infinity) revealed[i] = now + (i % 2) * 130;
          const t = Math.min(1, Math.max(0, (now - revealed[i]) / 520));
          size = 1 + 63 * (1-t)**2;
          animating ||= t < 1;
        }
        lens!.cell(i, b.x, y, b.width, b.height, size);
      });
      canvas.dataset.entry = t.toFixed(3);
      if (animating) schedule();
    }
    const intersection = new IntersectionObserver(([item]) => { visible = item.isIntersecting; schedule(); }, { rootMargin: "50% 0px" });
    intersection.observe(root);
    const capability = matchMedia("(hover: hover) and (pointer: fine)");
    capability.addEventListener("change", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    function visibility() {
      if (document.hidden) { frame?.(); frame = undefined; }
      else schedule();
    }
    document.addEventListener("visibilitychange", visibility);
    async function init() {
      const { createTeamLens } = await import("@/gl/TeamLens");
      await Promise.all(images.map(async img => {
        try { await img.decode(); } catch {
          img.src = initialsImage(img.alt);
          await img.decode().catch(() => {});
        }
      }));
      if (stopped) return;
      const build = () => {
        if (stopped || !getQuality().sections) return;
        lens = createTeamLens(canvas, images);
        schedule();
      };
      if (typeof requestIdleCallback === "function") idle = requestIdleCallback(build);
      else window.setTimeout(build, 0);
    }
    function lost(event: Event) { event.preventDefault(); lens?.dispose(); lens = undefined; previousFrame = ""; }
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", init);
    void init();
    return () => {
      stopped = true;
      if (idle !== undefined) window.cancelIdleCallback(idle);
      ScrollTrigger.removeEventListener("refresh", measure);
      cancel.current?.();
      frame?.();
      resize.disconnect();
      intersection.disconnect();
      capability.removeEventListener("change", schedule);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("visibilitychange", visibility);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", init);
      lens?.dispose();
    };
  }, [members, reduced]);
  const roster = members.length ? members : [{ name: TODO, role: TODO, photo: TODO }];
  return <section id="team" tabIndex={-1} className={styles.section} aria-labelledby="team-heading" data-hud-index="05" data-hud-name={siteCopy.observersName}>
    <h2 id="team-heading" className="label">{siteCopy.observers}</h2>
    <div ref={grid} className={styles.grid}>
      {roster.map(({ name, role, photo }, i) => {
        const fallback = initialsImage(name);
        const label = tba(name);
        return <figure key={i} onPointerEnter={event => {
          if (!name || name.startsWith(TODO) || event.pointerType === "touch" || !canHoverWithMotion()) return;
          cancel.current?.();
          cancel.current = scrambleText(event.currentTarget.querySelector("[data-name]")!, name, motionPriority.interaction);
        }} onPointerLeave={() => cancel.current?.()}>
          <div className={styles.portrait} data-label={siteCopy.resolve}><img src={photo && photo !== TODO ? photo : fallback} alt={label} width="400" height="500" decoding="async"
            data-cursor="media" data-cursor-label={siteCopy.resolve} onError={e => { if (e.currentTarget.src !== fallback) e.currentTarget.src = fallback; }} /></div>
          <figcaption><span className={styles.sr}>{label}</span><span data-name data-tba={label === "TBA" || undefined} aria-hidden="true">{label}</span><small>{tba(role)}</small></figcaption>
        </figure>;
      })}
      {!reduced && members.some(({ photo }) => photo && photo !== TODO) &&
        <canvas ref={surface} aria-hidden="true" aria-label={siteCopy.teamDisplay} />}
    </div>
  </section>;
}

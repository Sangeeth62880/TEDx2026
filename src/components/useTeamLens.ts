"use client";

import { useEffect, type RefObject } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { siteCopy } from "@/content/content";
import { observer } from "@/lib/observer";
import { getQuality } from "@/lib/performance";
import { nextFrame } from "@/lib/scroll";
import { teamCursor } from "@/lib/teamCursor";

export type TeamTravel = { x: number; mobile: boolean; wake?: () => void };

export function useTeamLens(
  host: RefObject<HTMLElement | null>,
  content: RefObject<HTMLElement | null>,
  surface: RefObject<HTMLCanvasElement | null>,
  reduced: boolean,
  travel?: TeamTravel,
) {
  useEffect(() => {
    const root = host.current, track = content.current, canvas = surface.current;
    if (!root || !track || !canvas || reduced) return;
    const items = Array.from(track.querySelectorAll<HTMLElement>("[data-team-item]"));
    const images = Array.from(track.querySelectorAll("img"));
    const imageIndex = new Map(images.map((image, index) => [image, index]));
    const fine = matchMedia("(hover: hover) and (pointer: fine)");
    const kind = travel ? "overlay" : "wall";
    let lens: ReturnType<typeof import("@/gl/TeamLens").createTeamLens>;
    let frame: (() => void) | undefined;
    let visible = Boolean(travel), initializing = false, disposed = false;
    let left = 0, top = 0, width = 0, height = 0;
    // The wall sits still while its section is held at the top of the viewport, so its position is the hold's plus an offset.
    const section = root.closest("section"), holder = travel ? null : section?.closest<HTMLElement>("[data-team-hold]") ?? null;
    let holdTop = 0, holdLength = 0;
    const viewTop = () => {
      if (travel) return top;
      const start = holdTop - scrollY;
      return top + (holdLength ? Math.max(start, Math.min(0, start + holdLength)) : start);
    };
    let previous = "";
    let boxes: { node: HTMLElement; x: number; y: number; width: number; height: number; image?: number }[] = [];
    function measure() {
      const view = root!.getBoundingClientRect();
      left = view.left;
      top = view.top;
      if (!travel) {
        const box = (section ?? root!).getBoundingClientRect(), outer = holder?.getBoundingClientRect() ?? box;
        holdTop = outer.top + scrollY;
        holdLength = Math.max(0, outer.height - box.height);
        top = view.top - box.top;
      }
      width = view.width;
      height = view.height;
      boxes = items.map(node => {
        const child = node.querySelector("img") ?? node.querySelector(".team-initials") ?? node;
        const box = child.getBoundingClientRect();
        return { node, x: box.left - left + (travel?.x ?? 0), y: box.top - view.top, width: box.width, height: box.height,
          image: child instanceof HTMLImageElement ? imageIndex.get(child) : undefined };
      });
      previous = "";
      schedule();
    }
    function hit(x: number, y: number) {
      if (!visible || (!travel && document.querySelector("[data-team-overlay]"))) return;
      const viewY = viewTop();
      if (x < left || x >= left + width || y < viewY || y >= viewY + height) return;
      const offset = travel?.x ?? 0;
      const box = boxes.find(box => x >= left + box.x - offset && x < left + box.x + box.width - offset &&
        y >= viewY + box.y && y < viewY + box.y + box.height);
      if (travel) return { target: null, hint: !travel.mobile && y > viewY + 60 && y < viewY + height - 60 ? siteCopy.teamDrag : undefined };
      if (box) return { target: box.node, rect: { x: left + box.x, y: viewY + box.y, width: box.width, height: box.height } };
      return { target: null };
    }
    function schedule() {
      if (!disposed && visible && !frame && !document.hidden) frame = nextFrame(draw);
    }
    function draw(now: number) {
      frame = undefined;
      if (!visible || !lens || !width || !height || document.hidden) return;
      // Keep the last contact-sheet frame under the moving wipe. No GPU
      // submissions are needed while the portal owns the interaction.
      if (!travel && document.querySelector("[data-team-overlay]")) return;
      if (!getQuality().sections) {
        canvas!.hidden = true;
        previous = "";
        return;
      }
      const y = viewTop();
      if (y >= innerHeight || y + height <= 0) return;
      const pointer = observer.getPointer(), smooth = observer.getSnapshot();
      const tap = root!.querySelector<HTMLElement>("[data-team-tapped], [data-team-item]:focus-visible");
      const selected = tap && boxes.find(box => box.node === tap);
      const active = Boolean(selected || (fine.matches && pointer.active && pointer.type !== "touch" &&
        pointer.x >= left && pointer.x < left + width && pointer.y >= y && pointer.y < y + height));
      const x = selected ? selected.x + selected.width / 2 : smooth.x - left;
      const py = selected ? selected.y + selected.height / 2 : smooth.y - y;
      const t = travel ? 1 : Math.max(0, Math.min(1, (innerHeight - y) / (innerHeight * .56)));
      const entry = t * t * (3 - 2 * t), shift = travel?.x ?? 0;
      const idle = active ? 0 : Math.floor(now * .012);
      const key = [shift, entry, active, active ? Math.round(x) : idle, active ? Math.round(py) : 0, width, height].join("/");
      if (key !== previous || canvas!.hidden) {
        previous = key;
        const dpr = Math.min(1, devicePixelRatio * (fine.matches ? .65 : 1));
        const w = Math.round(width * dpr), h = Math.round(height * dpr);
        if (canvas!.width !== w || canvas!.height !== h) {
          canvas!.width = w;
          canvas!.height = h;
        }
        canvas!.hidden = false;
        canvas!.dataset.entry = entry.toFixed(3);
        lens.begin(width, height, x, py, active, entry, Boolean(travel));
        for (const b of boxes) {
          const x = b.x - shift;
          if (b.image === undefined || x + b.width <= 0 || x >= width || y + b.y + b.height <= 0 || y + b.y >= innerHeight) continue;
          const edge = Math.min(1, Math.abs(x + b.width / 2 - width / 2) / (width * .5));
          lens.cell(b.image, x, b.y, b.width, b.height, 28 + 4 * Math.sin(now * .00065 + b.image * 2.4), edge);
        }
      }
      schedule();
    }
    async function init() {
      if (initializing || !images.length || (travel && root!.closest("[data-wipe]"))) return;
      initializing = true;
      try {
        const { createTeamLens } = await import("@/gl/TeamLens");
        await Promise.all(images.map(async image => {
          image.loading = "eager";
          await image.decode().catch(() => {});
        }));
        if (disposed) return;
        lens = createTeamLens(canvas!, images);
        schedule();
      } finally {
        initializing = false;
      }
    }
    function lost(event: Event) {
      event.preventDefault();
      canvas!.hidden = true;
      lens?.dispose();
      lens = undefined;
      previous = "";
    }
    function visibility() {
      if (document.hidden) { frame?.(); frame = undefined; }
      else schedule();
    }
    const view = new IntersectionObserver(([item]) => {
      visible = item.isIntersecting;
      if (visible && !lens && !initializing && getQuality().sections) void init();
      if (visible) schedule();
      else { frame?.(); frame = undefined; }
    }, { rootMargin: "25% 0px" });
    const resize = new ResizeObserver(measure);
    resize.observe(root);
    resize.observe(track);
    images.forEach(image => resize.observe(image));
    view.observe(root);
    measure();
    if (travel) {
      travel.wake = () => { if (!lens) void init(); else schedule(); };
      void init();
    }
    teamCursor[kind] = hit;
    ScrollTrigger.addEventListener("refresh", measure);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("team:resume", schedule);
    document.addEventListener("visibilitychange", visibility);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", init);
    return () => {
      disposed = true;
      frame?.();
      view.disconnect();
      resize.disconnect();
      lens?.dispose();
      if (travel) delete travel.wake;
      if (teamCursor[kind] === hit) delete teamCursor[kind];
      ScrollTrigger.removeEventListener("refresh", measure);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("team:resume", schedule);
      document.removeEventListener("visibilitychange", visibility);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", init);
      if (lens && travel) canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [host, content, surface, reduced, travel]);
}

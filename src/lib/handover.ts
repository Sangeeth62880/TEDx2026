import { clampUnit } from "./baseline";

/**
 * The one rule for every section boundary: the next section shows before the last one steps back. Positions are the
 * boundary's distance from the top of the viewport, in viewport heights.
 */
export const handover = {
  /** The outgoing section. Below .6 it no longer reads as content, so it stops there instead of fading out. */
  exit: { from: 1, to: .4, opacity: .6, shiftPx: -16 },
  /** The incoming section. */
  enter: { from: .95, to: .35, opacity: .2, shiftPx: 16, stagger: .06, nameStagger: .03 },
} as const;

/** 0 to 1 as a boundary rises from one viewport position to another. */
export const through = (position: number, from: number, to: number) => clampUnit((from - position) / (from - to));

/** Fades and lifts an outgoing element. `position` is its section's bottom edge. */
export function leave(node: HTMLElement | null | undefined, position: number) {
  if (!node) return;
  const { from, to, opacity, shiftPx } = handover.exit, t = through(position, from, to);
  node.style.opacity = t ? (1 - (1 - opacity) * t).toFixed(3) : "";
  node.style.transform = t ? `translateY(${(shiftPx * t).toFixed(2)}px)` : "";
}

"use client";

import { useSyncExternalStore } from "react";

const reducedQuery = "(prefers-reduced-motion: reduce)";
const fineQuery = "(hover: hover) and (pointer: fine)";

export const prefersReducedMotion = () => window.matchMedia(reducedQuery).matches;
export const hasFinePointer = () => window.matchMedia(fineQuery).matches;
export const canHoverWithMotion = () => hasFinePointer() && !prefersReducedMotion();

function subscribeToMotion(listener: () => void) {
  const query = window.matchMedia(reducedQuery);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

export function useReducedMotion() {
  return useSyncExternalStore(subscribeToMotion, prefersReducedMotion, () => false);
}

type ActiveEffect = { priority: number; settle: () => void; group?: string; members: Set<() => void> };
let active: ActiveEffect | undefined;

export const motionPriority = { hud: 0, scroll: 1, reveal: 2, interaction: 3, route: 5 };

/** Effects with the same `group` are parts of one effect: they run together instead of cancelling each other. */
export function claimAnomaly(priority: number, settle: () => void, group?: string) {
  if (prefersReducedMotion() || (active && active.priority > priority)) return;
  const previous = active;
  const joins = group !== undefined && previous?.group === group && previous.priority === priority;
  const members = joins ? previous.members : new Set<() => void>();
  const effect: ActiveEffect = joins ? previous : { priority, group, members, settle: () => [...members].forEach(member => member()) };
  const member = () => settle();
  members.add(member);
  if (!joins) {
    active = effect;
    previous?.settle();
  }
  return () => {
    members.delete(member);
    if (!members.size && active === effect) active = undefined;
  };
}

export function hasActiveAnomaly() {
  return active !== undefined;
}

export function settleAnomaly() {
  const previous = active;
  active = undefined;
  previous?.settle();
}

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

type ActiveEffect = { priority: number; settle: () => void };
let active: ActiveEffect | undefined;

export const motionPriority = { hud: 0, scroll: 1, reveal: 2, interaction: 3, hunt: 4, route: 5 };

export function claimAnomaly(priority: number, settle: () => void) {
  if (prefersReducedMotion() || (active && active.priority > priority)) return;
  const previous = active;
  const effect = { priority, settle };
  active = effect;
  previous?.settle();
  return () => {
    if (active === effect) active = undefined;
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

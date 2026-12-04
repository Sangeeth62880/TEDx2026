import { useSyncExternalStore } from "react";

export const anomalyMarks = { about: 1, journey: 2, footer: 4 } as const;
export type AnomalyMark = keyof typeof anomalyMarks;
const all = 7;
const rewarded = 8;
const key = "tedxcusat:anomaly-hunt";
let state = 0;
const listeners = new Set<() => void>();
let hydrated = false;

function hydrate() {
  if (hydrated) return;
  hydrated = true;
  try {
    const stored = Number(localStorage.getItem(key));
    if ((Number.isInteger(stored) && stored >= 0 && stored <= all) || stored === (all | rewarded)) state = stored;
  } catch { /* Discoveries remain available for this visit. */ }
}

function save(value: number) {
  state = value;
  try { localStorage.setItem(key, String(state)); } catch { /* The in-memory state is still valid. */ }
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  hydrate();
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useDiscoveries() {
  return useSyncExternalStore(subscribe, () => state & all, () => 0);
}

export function discoverAnomaly(mark: AnomalyMark) {
  hydrate();
  const bit = anomalyMarks[mark];
  if (state & bit) return false;
  save(state | bit);
  window.dispatchEvent(new Event("dust:wake"));
  return true;
}

export const foundAboutAnomaly = () => Boolean(state & anomalyMarks.about);

export function rewardPending() {
  hydrate();
  return state === all;
}

export function consumeReward() {
  if (rewardPending()) save(state | rewarded);
}

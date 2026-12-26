import { countdownSection as config } from "@/data/countdown";

export type Phase = "before" | "live" | "after";
/** Absolute instants in milliseconds, so every visitor counts to the same moment. */
export type Span = { start: number; end: number };
export type Reading = { phase: Phase; days: number; hours: number; minutes: number; seconds: number };

/** Always derived from the absolute dates, so nothing accumulates drift. `out` is reused. */
export function readClock(now: number, { start, end }: Span, out: Reading) {
  out.phase = now < start ? "before" : now < end ? "live" : "after";
  const left = Math.max(0, Math.ceil((start - now) / 1000));
  out.days = Math.floor(left / 86400);
  out.hours = Math.floor(left / 3600) % 24;
  out.minutes = Math.floor(left / 60) % 60;
  out.seconds = left % 60;
  return out;
}

/** The current instant, or a simulated one that keeps running, in development builds. */
export function createNow() {
  if (process.env.NODE_ENV === "production" || !config.flags.SIMULATED_NOW) return Date.now;
  // An unescaped "+05:30" arrives as a space.
  const simulated = Date.parse(new URLSearchParams(location.search).get("countdownNow")?.replace(" ", "+") ?? "");
  if (!Number.isFinite(simulated)) return Date.now;
  const offset = simulated - Date.now();
  return () => Date.now() + offset;
}

const part = (value: number, unit: string) => `${value} ${unit}${value === 1 ? "" : "s"}`;
export const spokenTime = ({ days, hours, minutes }: Reading) => [part(days, "day"), part(hours, "hour"), part(minutes, "minute")].join(", ");

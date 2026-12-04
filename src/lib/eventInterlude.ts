import { siteCopy, tba } from "@/content/content";

export function eventInterlude(event: { date: string; calendarDate?: string; venue: string }) {
  if (tba(event.date) === "TBA" || tba(event.venue.trim()) === "TBA") return;
  const date = event.calendarDate;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  const day = Date.parse(`${date}T00:00:00Z`);
  if (!Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== date) return;
  // Use the Kochi calendar day when only the date is known.
  const start = Date.parse(`${date}T00:00:00+05:30`);
  return { date, venue: event.venue, numerals: `${date.slice(8)} / ${date.slice(5, 7)}`, start, end: start + 86_400_000 };
}

export function countdown(now: number, start: number, end: number) {
  if (now >= end) return siteCopy.interludeArchived;
  if (now >= start) return siteCopy.interludeLive;
  const seconds = Math.ceil((start - now) / 1000);
  const days = String(Math.floor(seconds / 86400)).padStart(3, "0");
  const time = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
    .map(part => String(part).padStart(2, "0")).join(":");
  return `T-${days}:${time}`;
}

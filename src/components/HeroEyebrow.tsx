"use client";

import { siteCopy, tba } from "@/content/content";
import { eventDate } from "@/lib/site";
import { useSite } from "./SiteProvider";

export function HeroEyebrow({ className }: { className: string }) {
  const { event } = useSite();
  return <p className={className}>
    <span>{siteCopy.date.toUpperCase()} {tba(eventDate(event))}</span>
    {event.venue.name && <span>{event.venue.name}</span>}
  </p>;
}

import { organizers, venue } from "@/config/event";
import type { TicketStatus, TicketType } from "@/config/tickets";
import { content } from "@/content/content";

/** What every page shows. Staff manage it in the dashboard, except the venue and organizers, which are in config/event.ts. */
export type SiteDetails = {
  event: {
    /** ISO 8601 with an offset, or null until it is announced. */
    start: string | null;
    end: string | null;
    contactEmail: string;
    venue: { name: string; address: string; note: string; mapUrl: string; mapEmbedUrl: string };
    organizers: { name: string; phone: string }[];
  };
  ticketTypes: TicketType[];
};

/** Shown only until the backend has answered once. */
export const defaultSite: SiteDetails = {
  event: {
    start: content.event.start,
    end: null,
    contactEmail: content.contact.email,
    venue,
    organizers,
  },
  ticketTypes: [],
};

const statuses: TicketStatus[] = ["open", "sold_out", "coming_soon", "closed"];
const record = (value: unknown) => (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
const list = (value: unknown) => Array.isArray(value) ? value : [];
const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
const instant = (value: unknown) => Number.isFinite(Date.parse(text(value))) ? text(value) : null;

/** Keeps only the public fields, checked. Null if this is not the backend's answer. */
export function parseSite(data: unknown): SiteDetails | null {
  const { event, ticketTypes } = record(data);
  if (!event || !Array.isArray(ticketTypes)) return null;
  const details = record(event);
  return {
    event: {
      ...defaultSite.event,
      start: instant(details.start),
      end: instant(details.end),
      contactEmail: text(details.contactEmail) || defaultSite.event.contactEmail,
    },
    ticketTypes: ticketTypes.map(record).flatMap((type, index) => {
      const status = statuses.find(status => status === type.status), price = type.price;
      if (!text(type.slug) || !text(type.name) || !status || typeof price !== "number" || !(price > 0)) return [];
      return [{
        id: text(type.slug), slug: text(type.slug), name: text(type.name), description: text(type.description), price, status,
        attendeesPerTicket: 1, perks: list(type.perks).map(text).filter(Boolean),
        saleStart: instant(type.saleStart) ?? undefined, saleEnd: instant(type.saleEnd) ?? undefined,
        requiresStudentId: type.requiresStudentId === true, sortOrder: index + 1,
      }];
    }),
  };
}

const zone = { timeZone: "Asia/Kolkata" } as const;
const day = new Intl.DateTimeFormat("en-US", { ...zone, month: "long", day: "numeric", year: "numeric" });
const weekday = new Intl.DateTimeFormat("en-US", { ...zone, weekday: "long" });
const clock = new Intl.DateTimeFormat("en-US", { ...zone, hour: "numeric", minute: "2-digit" });
/** Newer ICU data puts a narrow space before AM, older a plain one, so the server and the browser could differ. */
const time = (value: string) => clock.format(Date.parse(value)).replace(/\s/g, " ");

/** "January 10, 2027", or nothing until it is announced. Always the date in Kochi. */
export const eventDate = ({ start }: SiteDetails["event"]) => start ? day.format(Date.parse(start)) : "";
/** "Sunday, January 10, 2027 · 9:00 AM – 6:00 PM". The end time shows only for an event that ends the same day. */
export function eventDateLine(event: SiteDetails["event"]) {
  if (!event.start) return "";
  const sameDay = event.end && eventDate({ ...event, start: event.end }) === eventDate(event);
  return `${weekday.format(Date.parse(event.start))}, ${eventDate(event)} · ${time(event.start)}${sameDay ? ` – ${time(event.end!)}` : ""}`;
}

/** When the event is over, in milliseconds. Without an end time that is the end of its day in Kochi. */
export function eventEnd({ start, end }: SiteDetails["event"]) {
  if (end) return Date.parse(end);
  const dayMs = 86_400_000, offset = 5.5 * 3_600_000;
  return (Math.floor((Date.parse(start!) + offset) / dayMs) + 1) * dayMs - offset;
}

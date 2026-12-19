import type { EventStatus } from "@/content/content";

export function resolveTicketStatus(event: { status: string; ticketUrl: string }): EventStatus {
  return event.status === "soldout" || (event.status === "open" && hasTicketUrl(event.ticketUrl)) ? event.status : "soon";
}

export function hasTicketUrl(value: string) {
  return value.startsWith("https://");
}

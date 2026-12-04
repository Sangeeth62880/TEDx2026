import type { EventStatus } from "@/content/content";

import { clampUnit } from "./baseline";

export function finaleProgress(tickets: Pick<DOMRect, "top">, footer: Pick<DOMRect, "top">, height: number) {
  return {
    gather: clampUnit((height * .84 - tickets.top) / (height * .79)),
    restore: clampUnit((height * .94 - footer.top) / (height * .64)),
  };
}

export function resolveTicketStatus(event: { status: string; ticketUrl: string }, preview?: EventStatus): EventStatus {
  return preview ?? (event.status === "soldout" || (event.status === "open" && hasTicketUrl(event.ticketUrl)) ? event.status : "soon");
}

export function hasTicketUrl(value: string) {
  return value.startsWith("https://");
}

import type { EventStatus } from "@/content/content";

import { clampUnit } from "./baseline";

export function finaleProgress(tickets: Pick<DOMRect, "top">, footer: Pick<DOMRect, "top" | "height">, height: number) {
  const restoreStart = height * .94;
  // Short footers reach the end of the page before their top reaches 30vh.
  const restoreTravel = Math.max(1, Math.min(height * .64, restoreStart - (height - footer.height + 1)));
  return {
    gather: clampUnit((height * .84 - tickets.top) / (height * .79)),
    restore: clampUnit((restoreStart - footer.top) / restoreTravel),
  };
}

export function resolveTicketStatus(event: { status: string; ticketUrl: string }, preview?: EventStatus): EventStatus {
  return preview ?? (event.status === "soldout" || (event.status === "open" && hasTicketUrl(event.ticketUrl)) ? event.status : "soon");
}

export function hasTicketUrl(value: string) {
  return value.startsWith("https://");
}

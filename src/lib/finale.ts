import type { EventStatus } from "@/content/content";

import { clampUnit } from "./baseline";

export function footerProgress(footer: Pick<DOMRect, "top" | "height">, height: number) {
  const restoreStart = height * .94;
  // Short footers reach the end of the page before their top reaches 30vh.
  const restoreTravel = Math.max(1, Math.min(height * .64, restoreStart - (height - footer.height + 1)));
  return clampUnit((restoreStart - footer.top) / restoreTravel);
}

export function resolveTicketStatus(event: { status: string; ticketUrl: string }): EventStatus {
  return event.status === "soldout" || (event.status === "open" && hasTicketUrl(event.ticketUrl)) ? event.status : "soon";
}

export function hasTicketUrl(value: string) {
  return value.startsWith("https://");
}

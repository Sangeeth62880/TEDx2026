import type { Metadata } from "next";
import { preload } from "react-dom";
import { artwork, content, siteCopy, tba } from "@/content/content";
import { resolveTicketStatus } from "@/lib/finale";
import { Cursor } from "@/components/global/Cursor";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { TicketBooking } from "@/components/TicketBooking";

export const metadata: Metadata = { title: { absolute: siteCopy.booking.metadata } };

export default async function TicketsPage({ searchParams }: { searchParams: Promise<{ status?: string; tiers?: string }> }) {
  const { event } = content;
  let status = resolveTicketStatus(event);
  let url = status === "open" ? event.ticketUrl : undefined;
  let tiers = event.tickets.filter(tier => tba(tier.name) !== "TBA");
  if (process.env.NODE_ENV === "development") {
    const params = await searchParams;
    if (params.status === "soon" || params.status === "open" || params.status === "soldout") status = params.status;
    if (params.tiers === "fixture" || status === "open" && !url) {
      const { previewTiers, previewUrl } = await import("./preview.lab");
      if (params.tiers === "fixture") tiers = previewTiers;
      if (status === "open" && !url) url = previewUrl;
    }
  }

  preload(artwork.hero.portrait, { as: "image", fetchPriority: "high" });
  return <>
    <SiteHeader tickets />
    <Cursor />
    <main data-tickets-page>
      <TicketBooking status={status} url={url} tiers={tiers} />
      <SiteFooter tickets />
    </main>
  </>;
}

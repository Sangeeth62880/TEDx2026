import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { siteCopy } from "@/content/content";
import { TicketsPortal } from "@/components/TicketsPortal";
import { getSite, readFreshSite } from "@/lib/siteData";
import { getTicketStatus } from "@/lib/ticketTypes";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ref?: string | string[] }>;
};

async function findTicket(params: Props["params"]) {
  const { slug } = await params;
  return (await getSite()).ticketTypes.find(type => type.slug === slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const ticket = await findTicket(params);
  return {
    title: ticket ? `${ticket.name} | ${siteCopy.navigation.tickets}` : siteCopy.navigation.tickets,
    description: "Register and submit UPI payment verification for TEDxCUSAT.",
  };
}

/** Only a type on sale has a page. Reading the query makes this render per request, so the sale window is current. */
export default async function TicketPage({ params, searchParams }: Props) {
  const { slug } = await params;
  let ticket = await findTicket(params);
  let status = ticket && getTicketStatus(ticket, Date.now());
  if (status !== "open") {
    // The kept copy can be older than a ticket that has just gone on sale, so nobody is sent away on its word alone.
    const fresh = await readFreshSite(8_000);
    if (fresh) {
      ticket = fresh.ticketTypes.find(type => type.slug === slug);
      status = ticket && getTicketStatus(ticket, Date.now());
    }
  }
  if (!ticket || status !== "open") {
    // The cards say why. Ambassadors' links carry ?ref=, which has to survive the way back.
    const query = new URLSearchParams({ notice: status ?? "not_found" });
    const { ref } = await searchParams;
    if (typeof ref === "string") query.set("ref", ref);
    redirect(`/tickets?${query}`);
  }
  return <TicketsPortal ticket={ticket} />;
}

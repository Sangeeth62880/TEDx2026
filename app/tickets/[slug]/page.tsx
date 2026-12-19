import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { siteCopy } from "@/content/content";
import { TicketsPortal } from "@/components/TicketsPortal";
import { getTicketStatus, getTicketTypes } from "@/lib/ticketTypes";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ref?: string | string[] }>;
};

async function findTicket(params: Props["params"]) {
  const { slug } = await params;
  return (await getTicketTypes()).find(type => type.slug === slug);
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
  const ticket = await findTicket(params);
  if (!ticket || getTicketStatus(ticket, Date.now()) !== "open") {
    // Ambassadors' links carry ?ref=, which has to survive the way back to the cards.
    const { ref } = await searchParams;
    redirect(typeof ref === "string" ? `/tickets?ref=${encodeURIComponent(ref)}` : "/tickets");
  }
  return <TicketsPortal ticket={ticket} />;
}

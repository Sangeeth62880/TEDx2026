import type { Metadata } from "next";
import { siteCopy } from "@/content/content";
import { TicketTypes } from "@/components/TicketTypes";
import { getTicketTypes } from "@/lib/ticketTypes";

export const metadata: Metadata = {
  title: siteCopy.navigation.tickets,
  description: "Choose a ticket for TEDxCUSAT.",
};

export default async function TicketsPage() {
  return <TicketTypes types={await getTicketTypes()} renderedAt={Date.now()} />;
}

import type { Metadata } from "next";
import { siteCopy } from "@/content/content";
import { TicketTypes } from "@/components/TicketTypes";

export const metadata: Metadata = {
  title: siteCopy.navigation.tickets,
  description: "Choose a ticket for TEDxCUSAT.",
};

export default function TicketsPage() {
  return <TicketTypes renderedAt={Date.now()} />;
}

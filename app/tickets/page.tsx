import type { Metadata } from "next";
import { siteCopy } from "@/content/content";
import { TicketsPortal } from "@/components/TicketsPortal";

export const metadata: Metadata = {
  title: siteCopy.navigation.tickets,
  description: "Register and submit UPI payment verification for TEDxCUSAT.",
};

export default function TicketsPage() {
  return (
    <>
      <TicketsPortal />
    </>
  );
}

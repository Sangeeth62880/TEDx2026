import type { TicketTier } from "@/content/content";

export const previewTiers: TicketTier[] = [
  { name: "Test tier A", price: "₹0", note: "Preview fixture", available: true },
  { name: "Test tier B", available: true },
  { name: "Test tier C", available: false },
];

export const previewUrl = "https://example.invalid/";

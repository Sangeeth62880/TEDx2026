import { encode } from "uqr";
import { type TicketStatus, type TicketType } from "@/config/tickets";

/** Any other status wins. "open" follows the sale window, whose end is exclusive. */
export function getTicketStatus({ status, saleStart, saleEnd }: TicketType, now: number): TicketStatus {
  if (status !== "open") return status;
  if (saleEnd && now >= Date.parse(saleEnd)) return "closed";
  if (saleStart && now < Date.parse(saleStart)) return "coming_soon";
  return "open";
}

/** When the next sale window opens or closes, if any is still ahead. */
export function nextStatusChange(types: TicketType[], now: number): number | undefined {
  const ahead = types
    .flatMap(({ saleStart, saleEnd }) => [saleStart, saleEnd])
    .map(date => date ? Date.parse(date) : NaN)
    .filter(time => time > now);
  return ahead.length ? Math.min(...ahead) : undefined;
}

export function formatPrice(price: number): string {
  return `₹${price.toLocaleString("en-IN")}`;
}

/** The same link the backend's own QR carries, with the ticket type's amount. */
export function upiLink(upiId: string, payee: string, price: number): string {
  return `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payee)}&am=${price.toFixed(2)}&cu=INR`;
}

/** A QR code as one SVG path on a grid of `size` modules. The quiet zone is left to the frame around it. */
export function qrPath(text: string): { size: number; path: string } {
  const { data, size } = encode(text, { ecc: "M", border: 0 });
  return {
    size,
    path: data.flatMap((row, y) => row.map((dark, x) => dark ? `M${x} ${y}h1v1h-1z` : "")).join(""),
  };
}

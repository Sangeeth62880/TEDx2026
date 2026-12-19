/**
 * Ticket types. This file is the only place to edit them until the backend serves them
 * (docs/tickets-backend-handoff.md). Read them through getTicketTypes() in src/lib/ticketTypes.ts.
 *
 * KEEP PRICES EQUAL TO THE BACKEND'S TICKET PRICE. The page asks the visitor to pay `price`, but the
 * registration backend still records the one price it signs into its payment quote, whatever the type.
 */
export type TicketStatus = "open" | "sold_out" | "coming_soon" | "closed";

export type TicketType = {
  id: string;
  /** The address: /tickets/<slug>. */
  slug: string;
  name: string;
  /** One line. */
  description: string;
  /** Whole rupees for one ticket, covering everyone it admits. */
  price: number;
  attendeesPerTicket: number;
  perks?: string[];
  /** "open" follows saleStart and saleEnd. Any other value is set by hand and wins over the dates. */
  status: TicketStatus;
  /** ISO 8601 with an offset, such as "2026-12-25T09:00:00+05:30". */
  saleStart?: string;
  saleEnd?: string;
  requiresStudentId: boolean;
  sortOrder: number;
};

/**
 * Shows the student ID upload and the extra attendee fields. The registration backend accepts neither,
 * so what is typed there is NOT SENT. Turn this on only once it does, and add the fields to handleSubmit
 * in TicketsPortal.tsx and to the proxy in app/api/tickets/route.ts in the same change.
 */
export const ENABLE_EXTENDED_FIELDS: boolean = false;

/** Closed types leave the grid. Turn this on to keep them there, dimmed like a sold out one. */
export const SHOW_CLOSED_TICKETS: boolean = false;

// PLACEHOLDERS: names, prices, descriptions and student ID rules are not confirmed by the organisers.
// Held at "coming_soon" so nobody can buy one. Set "open" once the details are real.
const placeholder = "Placeholder. Details to be confirmed.";

export const ticketTypes: TicketType[] = [
  {
    id: "early-bird",
    slug: "early-bird",
    name: "Early Bird",
    description: placeholder,
    price: 1,
    attendeesPerTicket: 1,
    status: "coming_soon",
    requiresStudentId: false,
    sortOrder: 1,
  },
  {
    id: "student",
    slug: "student",
    name: "Student",
    description: placeholder,
    price: 1,
    attendeesPerTicket: 1,
    status: "coming_soon",
    requiresStudentId: true,
    sortOrder: 2,
  },
  {
    id: "general",
    slug: "general",
    name: "General",
    description: placeholder,
    price: 1,
    attendeesPerTicket: 1,
    status: "coming_soon",
    requiresStudentId: false,
    sortOrder: 3,
  },
];

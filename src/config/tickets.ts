/** Staff manage the ticket types in the dashboard, under Tickets. Pages read them with useSite(), or getSite() on the server. */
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
  /** "open" follows saleStart and saleEnd. The backend has settled any other value already. */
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

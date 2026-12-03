# Phase 6 · Team, Store, booking, and contact

The homepage links to the existing route names, `/team`, `/merch`, and `/tickets`. All three pages use the same masthead and contact footer. Next.js preserves the trailing-slash redirects to their canonical paths.

| Destination | Public state | When approved information is available |
| --- | --- | --- |
| Team | Credits announcement | Credits in supplied group and role order. Portraits appear when the directory has a consistent set. |
| Store | Merchandise announcement | An external store link or approved products with images, prices, and purchase links. |
| Tickets | Booking announcement | Canonical date and time with time zone, venue and optional map, a closed status or direct booking action. |
| Contact | Public outreach address, Instagram, LinkedIn | Optional approved footer copy and any additional verified channels. |

The previous roster, merchandise prices, and booking links belong to Genesis. The shared contact footer uses the organization’s published outreach mailbox and profiles. [Previous team](https://tedxcusat.in/team) · [Previous store](https://tedxcusat.in/merch) · [Previous tickets](https://tedxcusat.in/tickets) · [Official contact links](https://linktr.ee/tedxcusat) · [TEDxCUSAT on LinkedIn](https://in.linkedin.com/company/tedxcusat2025)

## Review

| Mobile masthead | Hierarchy | ANOMALY fit | Action clarity | Responsive | Cost |
| --- | ---: | ---: | ---: | ---: | ---: |
| Lockup and links on one shared row | 3 | 4 | 3 | 3 | 5 |
| Lockup above a full-width link row | 5 | 4 | 5 | 5 | 5 |

The full-width row kept Store and Tickets aligned with the other links. Public navigation fit at 320 px without horizontal overflow. The booking link in the open-state fixture stayed directly usable above the fold on mobile and was repeated in the final event section. Its time and venue remain plain HTML. The checkout fixture used a mocked destination.

- [Public routes at desktop and mobile sizes](routes/contact-sheet.jpg)
- [Navigation comparison, booking states, and footer](routes/booking-and-navigation.jpg)
- [Grouped team fixture](routes/1440-team-credits.jpg) · [Product fixture](routes/1440-store-products.jpg) · [Mobile ticket fixture](routes/390-open-tickets.jpg)

Chromium checks covered 390, 1440, and 1920 px, with a 320 px overflow pass. Verified direct loads, 308 redirects, current-page state, keyboard and touch navigation, opening of configured booking with JavaScript disabled, and pending and closed booking states. No real checkout was opened. Event date, venue, signup and purchase destinations, roster, products, and footer license wording remain launch inputs.

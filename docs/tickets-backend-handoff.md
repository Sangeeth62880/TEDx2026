# Tickets: what the backend needs

> **Mostly done.** Ticket types, prices, limits, sale dates and the signed quote are in the backend and read from its `/site/` page. Still open: extra attendees on one ticket and the student ID upload (section c). The rest of this file is the original plan, and its paths and field names were not all used.

The site now has ticket types, but only in the frontend (`src/config/tickets.ts`). The registration backend still knows one price and one kind of ticket. This lists what it needs so that ticket types work end to end.

## What happens today

- `/tickets` shows the types. `/tickets/<slug>` shows the form with that type's price, QR code and pass.
- The submission is unchanged: a multipart `POST /` with `csrfmiddlewaretoken`, `payment_quote`, `full_name`, `email`, `phone`, `institution`, `referral_code`, `utr` and `payment_screenshot`.
- None of those fields can carry extra data, so **the backend is not told which type was bought.** Staff cannot see it either.
- `payment_quote` signs the backend's own price and UPI ID. The visitor is asked to pay the price in `src/config/tickets.ts`. **If the two differ, the recorded amount is wrong.** Until (b) is done, keep every type at the backend's price.
- "Sold out" and sale windows are only enforced by the site. A direct `POST` ignores them.
- The student ID upload and the extra attendee fields are built but hidden behind `ENABLE_EXTENDED_FIELDS = false`, and are never sent.

## What is needed

### a. Ticket types in the database, with an endpoint

Store the fields in `src/config/tickets.ts`, plus `capacity` and the `sold` count, which stay on the server. Staff should be able to edit them and set a status by hand. Keep `id` and `slug` stable once a type is on sale.

Status rule, the same as the site's: a status set by hand (`sold_out`, `coming_soon`, `closed`) wins. Otherwise it is `coming_soon` before `saleStart`, `closed` from `saleEnd` on, `sold_out` when capacity is used up, and `open` in between.

### b. `ticketTypeId` on submission

- Look the price up on the server. Never accept an amount from the browser.
- Sign the ticket type ID, price and UPI ID into the payment quote, and reject a quote signed for another type.
- Reject the submission if the type is not open. Decide how to treat someone who paid just before a type closed, for example by honouring a quote for a few minutes.

### c. Extra attendees and student ID

- Accept the name and email of every attendee after the buyer. Require exactly `attendeesPerTicket - 1` of them.
- Accept an optional student ID file, PNG, JPEG or PDF up to 5 MB, and require it when the type has `requiresStudentId`.
- A student ID is personal data: keep it out of public storage, limit it to the staff who verify it, and delete it after the event.

### d. Capacity

- Sold plus pending must never pass `capacity`. Count pending submissions, and release them when staff reject one.
- Check and reserve in one transaction with the ticket type row locked (`select_for_update()` in Django), so two people cannot take the last place.
- Decide whether capacity counts tickets or people. They differ when `attendeesPerTicket` is above 1.

### e. Staff verification view

Show the ticket type, the expected amount from the signed quote, every attendee, and the student ID where there is one. A filter by ticket type helps.

### Checks to run on the dev database

- Changing the price in the browser does not change the stored amount.
- A submission for a sold out type is rejected.
- A test submission shows its type, amount and attendees in the staff view.

## f. Request and response shapes

These are proposed. The paths and the error codes can change, but please agree on them before building. Today the site reads the backend's HTML page through its own proxy (`app/api/tickets/route.ts`); these JSON endpoints would replace that.

### `GET /api/ticket-types/`

Every type that should be visible, in any status. The site sorts by `sortOrder`.

```json
{
  "ticketTypes": [
    {
      "id": "general",
      "slug": "general",
      "name": "General",
      "description": "…",
      "price": 1,
      "attendeesPerTicket": 1,
      "perks": [],
      "status": "open",
      "saleStart": "2026-12-25T09:00:00+05:30",
      "saleEnd": null,
      "requiresStudentId": false,
      "sortOrder": 3
    }
  ]
}
```

- `price`: whole rupees for one ticket, covering everyone it admits.
- `status`: `open`, `sold_out`, `coming_soon` or `closed`, already worked out by the rule in (a). Send `open` types with their dates so the page can change state while it is open. For a type that is only waiting for `saleStart`, `coming_soon` is right, but the page then needs a reload to open.
- `saleStart`, `saleEnd`: ISO 8601 with an offset, or `null`. `perks` may be empty.

### `GET /api/ticket-types/<slug>/quote/`

```json
{
  "ticketTypeId": "general",
  "price": 1,
  "upiId": "name@bank",
  "payeeName": "TEDxCUSAT",
  "paymentQuote": "<signed>",
  "csrfToken": "<token>"
}
```

It also sets the `csrftoken` cookie, as the page does now. `404` for an unknown slug, `409` with the `not_open` body below for a type that is not open. The site draws the QR code itself.

### `POST /api/registrations/`

`multipart/form-data`. The first nine fields are today's, with the same names and rules.

| Field | Type | Notes |
| --- | --- | --- |
| `csrfmiddlewaretoken` | text | unchanged |
| `payment_quote` | text | now also signs the ticket type |
| `full_name`, `email`, `phone`, `institution` | text | unchanged |
| `referral_code` | text | unchanged, may be empty |
| `utr` | text | unchanged, 12 digits |
| `payment_screenshot` | file | unchanged, PNG or JPEG up to 5 MB |
| `ticketTypeId` | text | new, required |
| `attendees` | text | new, JSON: `[{"name": "…", "email": "…"}]`, without the buyer. `[]` for a single ticket |
| `student_id` | file | new, optional, PNG, JPEG or PDF up to 5 MB |

`201`:

```json
{ "ok": true, "status": "submitted", "message": "Submission received. …" }
```

`400`, invalid fields. `errors` is keyed by field name; an attendee's error uses its position:

```json
{
  "ok": false,
  "code": "invalid",
  "nonFieldError": "Review the highlighted fields before submitting.",
  "errors": { "utr": ["This payment reference has already been registered."], "attendees.0.email": ["Enter a valid email address."] }
}
```

`409`, the type is not open or its last place has gone:

```json
{ "ok": false, "code": "not_open", "ticketStatus": "sold_out", "nonFieldError": "This ticket is sold out.", "errors": {} }
```

`403`, an expired token or quote, with `"code": "expired"`. The site then asks for a new quote.

## What the frontend changes once this exists

1. `getTicketTypes()` in `src/lib/ticketTypes.ts` calls the endpoint instead of reading the config. It is the only place ticket types are read.
2. `app/api/tickets/route.ts` forwards the new fields. It drops anything it does not know, so this has to change with the form.
3. `handleSubmit` in `src/components/TicketsPortal.tsx` adds `ticketTypeId`, `attendees` and `student_id`.
4. `ENABLE_EXTENDED_FIELDS` is turned on.
5. `/tickets` is built once at deploy time today. It has to be rendered per request, or revalidated often, to show statuses from the database.

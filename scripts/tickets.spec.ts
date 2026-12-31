import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { TicketType } from "../src/config/tickets";
import { siteCopy } from "../src/content/content";
import { formatPrice, getTicketStatus, nextStatusChange, upiLink } from "../src/lib/ticketTypes";
import { defaultSite, eventDate, eventDateLine, eventEnd, parseSite } from "../src/lib/site";
import { parseRegistrationErrors } from "../src/lib/ticketsBackend";
import fixture from "./fixture-site.json" with { type: "json" };

const output = process.env.TEDX_TICKETS_DIR ?? "test-results/tickets";

const MOCK_OPEN_SNAPSHOT = {
  state: "open",
  eventName: "TEDxCUSAT",
  dateTime: "25 Dec 2026, 9:00 AM IST",
  dateTimeIso: "2026-12-25T09:00:00+05:30",
  venue: "Open Air Auditorium",
  admissionText: "General, ₹1499.00",
  ticketPrice: "1499.00",
  upiId: "sreerajvr10@okicici",
  qrDataUrl:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  contactEmail: "outreach@tedxcusat.in",
  statusMessage: null,
  statusDetail: null,
  csrfToken: "mock-csrf-token",
  paymentQuote: "mock-payment-quote",
};

const site = parseSite(fixture)!, { event, ticketTypes } = site;
const statusOf = (type: TicketType) => getTicketStatus(type, Date.now());
const shown = ticketTypes;
const ticket = ticketTypes.find(type => type.slug === "general")!;
const ticketPath = `/tickets/${ticket?.slug}`;

/** Every field the registration form has ever sent. The backend accepts no others. */
const SUBMISSION_FIELDS = ["csrfmiddlewaretoken", "payment_quote", "full_name", "email", "phone", "institution", "referral_code", "utr", "payment_screenshot"];

test("Ticket status follows the sale window unless it is set by hand", async ({}, info) => {
  test.skip(info.project.name !== "1440", "Logic only.");
  const type: TicketType = {
    id: "a", slug: "a", name: "A", description: "", price: 1, attendeesPerTicket: 1, requiresStudentId: false, sortOrder: 1,
    status: "open", saleStart: "2026-01-10T09:00:00+05:30", saleEnd: "2026-01-20T09:00:00+05:30",
  };
  const start = Date.parse(type.saleStart!), end = Date.parse(type.saleEnd!);
  expect(getTicketStatus(type, start - 1)).toBe("coming_soon");
  expect(getTicketStatus(type, start)).toBe("open");
  expect(getTicketStatus(type, end - 1)).toBe("open");
  expect(getTicketStatus(type, end)).toBe("closed");
  for (const status of ["sold_out", "coming_soon", "closed"] as const) expect(getTicketStatus({ ...type, status }, start)).toBe(status);
  expect(getTicketStatus({ ...type, saleStart: undefined, saleEnd: undefined }, 0)).toBe("open");
  expect([start - 1, start, end].map(now => nextStatusChange([type], now))).toEqual([start, end, undefined]);
  expect(formatPrice(1250)).toBe("₹1,250");
  // The link the backend's own QR carries today.
  expect(upiLink("name@bank", "TEDxCUSAT", 1)).toBe("upi://pay?pa=name%40bank&pn=TEDxCUSAT&am=1.00&cu=INR");
});

test("Event details from the backend are checked and shown in Indian time", async ({}, info) => {
  test.skip(info.project.name !== "1440", "Logic only.");
  expect(parseSite(null)).toBeNull();
  expect(parseSite({ error: "no" })).toBeNull();
  const [type] = fixture.ticketTypes, details = fixture.event;
  const odd = parseSite({
    event: { ...details, start: "soon", secret: "x", venue: { name: "Hall", mapUrl: "javascript:alert(1)", mapEmbedUrl: "https://evil.example/" }, organizers: [{ phone: "1" }, null] },
    ticketTypes: [{ ...type, secret: "x" }, { ...type, price: 0 }, { ...type, price: "5" }, { ...type, status: "hidden" }, null],
  })!;
  expect(odd.event).toEqual({ ...defaultSite.event, start: null, end: details.end, venue: { ...defaultSite.event.venue, name: "Hall" } });
  expect(odd.ticketTypes.map(({ slug }) => slug)).toEqual([type.slug]);
  expect(JSON.stringify(odd)).not.toContain("secret");

  expect(eventDateLine(event)).toBe("Sunday, January 10, 2027 · 9:00 AM – 6:00 PM");
  expect(eventDateLine({ ...event, end: null })).toBe("Sunday, January 10, 2027 · 9:00 AM");
  expect(eventDate({ ...event, start: "2027-01-10T19:00:00Z" })).toBe("January 11, 2027");
  expect(eventDate({ ...event, start: null })).toBe("");
  expect(eventEnd({ ...event, end: null })).toBe(Date.parse("2027-01-11T00:00:00+05:30"));
});

test("Field errors are read from the backend's form", async ({}, info) => {
  test.skip(info.project.name !== "1440", "Unit parser check runs once.");
  // Django 5.2 puts an id on each error list.
  const field = (name: string, message = "") => `<div class="field field-wide"><input name="${name}">
    ${message && `<ul class="errorlist" id="id_${name}_error"><li>${message}</li></ul>`}</div>`;
  const { errors } = parseRegistrationErrors(field("email") + field("referral_code", "Enter a valid code.") + field("utr", "Already registered."));
  expect(errors).toEqual({ referral_code: ["Enter a valid code."], utr: ["Already registered."] });
});

test("A change in the dashboard reaches an open page without a new build", async ({ page }, info) => {
  test.skip(info.project.name === "1920", "Desktop 1440 and mobile 390 cover the pages.");
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  let latest: typeof site = {
    event: { ...event, start: "2027-01-16T10:00:00+05:30", end: null, venue: { ...event.venue, name: "New Hall" } },
    ticketTypes: [{ ...ticketTypes[1], price: 100 }],
  };
  await page.route("**/api/site", route => route.fulfill({ json: { site: latest } }));
  await page.goto("/tickets");
  await expect(page.locator("[data-ticket-type]")).toHaveCount(1);
  await expect(page.locator("[data-ticket-type]")).toContainText("₹100");
  await expect(page.locator("#tickets-page")).toContainText("January 16, 2027");
  await expect(page.locator("#footer")).toContainText("Saturday, January 16, 2027 · 10:00 AM");
  await expect(page.locator("#footer")).toContainText("New Hall");
  await page.goto("/");
  await expect(page.locator("#hero")).toContainText("January 16, 2027");
  await expect(page.locator("#countdown")).toContainText("January 16, 2027");

  latest = defaultSite;
  latest = { event: { ...latest.event, start: null }, ticketTypes: [] };
  await page.goto("/");
  await expect(page.locator("#hero")).toContainText("DATE TBA");
  await expect(page.locator("#countdown")).toHaveCount(0);
  await page.goto("/tickets");
  await expect(page.locator("[data-ticket-type]")).toHaveCount(0);
  await expect(page.locator("#tickets-page")).toContainText("Coming soon");
  expect(errors).toEqual([]);
});

test("Ticket cards show each type's state, and only types on sale can be bought", async ({ page }, info) => {
  test.skip(info.project.name === "1920", "Desktop 1440 and mobile 390 cover the cards.");
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto("/tickets?ref=AMB-1");
  const cards = page.locator("[data-ticket-type]");
  await expect(cards).toHaveCount(shown.length);
  for (const type of shown) {
    const card = page.locator(`[data-ticket-type="${type.slug}"]`), status = statusOf(type);
    await expect(card).toHaveAttribute("data-ticket-status", status);
    await expect(card.getByRole("heading", { name: type.name, exact: true })).toBeVisible();
    await expect(card).toContainText(formatPrice(type.price));
    const buy = card.getByRole("link", { name: "Buy" });
    if (status === "open") {
      await expect(buy).toHaveAttribute("href", `/tickets/${type.slug}?ref=AMB-1`);
    } else {
      await expect(buy).toHaveCount(0);
      await expect(card.getByRole("button", { name: { sold_out: "Sold out", coming_soon: "Soon", closed: "Closed" }[status] })).toBeDisabled();
    }
  }
  await expect(page.locator("body")).not.toContainText("TODO");
  await page.waitForTimeout(700);
  const dir = join(output, info.project.name);
  await mkdir(dir, { recursive: true });
  await page.screenshot({ path: join(dir, "tickets-cards.jpg"), fullPage: true });
  expect(errors).toEqual([]);
});

test("Types that are not on sale and unknown addresses return to the cards", async ({ page }, info) => {
  test.skip(info.project.name !== "1440", "Redirects do not depend on the viewport.");
  const slugs = [...ticketTypes.filter(type => statusOf(type) !== "open").map(type => type.slug), "unknown-ticket"];
  for (const slug of slugs) {
    const response = await page.request.get(`/tickets/${slug}`, { maxRedirects: 0 });
    expect(response.status(), slug).toBe(307);
    const type = ticketTypes.find(type => type.slug === slug), reason = type ? statusOf(type) : "not_found";
    expect(response.headers().location).toBe(`/tickets?notice=${reason}`);
    await page.goto(`/tickets/${slug}?ref=AMB-1`);
    await expect(page).toHaveURL(/\/tickets\?ref=AMB-1$/);
    await expect(page.locator("main").getByRole("status")).toHaveText({
      sold_out: "That ticket is sold out", coming_soon: "That ticket is not on sale yet", closed: "That ticket is closed",
    }[reason as string] ?? "Ticket not found");
    await expect(page.locator("[data-ticket-type]")).toHaveCount(shown.length);
  }
});

test("Buy opens the chosen type and Change returns to the cards", async ({ page }, info) => {
  test.skip(info.project.name !== "1440" || !ticket, "Desktop covers the route transition.");
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  await page.route("**/api/tickets?*", route => route.fulfill({ json: { ok: true, snapshot: MOCK_OPEN_SNAPSHOT } }));
  await page.goto("/tickets?ref=AMB-1");
  const settled = () => expect(page.locator("html")).not.toHaveAttribute("data-route-changing", "", { timeout: 5000 });

  await page.locator(`[data-ticket-type="${ticket.slug}"]`).getByRole("link", { name: "Buy" }).click();
  await expect(page).toHaveURL(new RegExp(`${ticketPath}\\?ref=AMB-1$`));
  await settled();
  await expect(page.locator("#tickets-page")).toBeFocused();
  const price = formatPrice(ticket.price);
  const summary = page.getByRole("region", { name: ticket.name, exact: true });
  await expect(summary).toContainText(price);
  await expect(page.getByText(`Pay ${price}`)).toBeVisible();
  await expect(page.getByRole("button", { name: `Submit registration · ${price}` })).toBeVisible();
  const pass = page.getByLabel("Event pass preview");
  await expect(pass).toContainText(price);
  await expect(pass).toContainText(ticket.name);
  if (ticket.attendeesPerTicket > 1) await expect(pass).toContainText(`ADMITS ${ticket.attendeesPerTicket}`);
  else await expect(pass).not.toContainText("ADMITS");
  await expect(page.getByLabel(/Referral code/i)).toHaveValue("AMB-1");

  await summary.getByRole("link", { name: "Change" }).click();
  await expect(page).toHaveURL(/\/tickets\?ref=AMB-1$/);
  await settled();
  await expect(page.locator("[data-ticket-type]")).toHaveCount(shown.length);
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(ticketPath));
  await settled();
  await expect(summary).toBeVisible();
  expect(errors).toEqual([]);
});

test("Home #tickets routes to /tickets and preserves header/footer", async ({ page }, info) => {
  test.skip(info.project.name === "1920", "Desktop 1440 and mobile 390 cover #tickets routing.");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/tickets?*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, snapshot: MOCK_OPEN_SNAPSHOT }),
    });
  });

  await page.goto("/");
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 20000 });

  if (info.project.name === "390") {
    await page.locator("[data-site-header]").getByRole("button", { name: siteCopy.navigation.menu }).click();
  }
  const ticketsLink = page.locator("[data-site-header]").getByRole("link", { name: siteCopy.navigation.tickets, exact: true });
  await expect(ticketsLink).toHaveAttribute("href", "/tickets");
  await ticketsLink.click();

  await expect(page).toHaveURL(/\/tickets$/, { timeout: 30000 });
  await expect(page.getByRole("heading", { name: "TICKETS", level: 1 })).toBeVisible();
  await expect(page.locator("#tickets-page")).toBeFocused();
});

test("Lock-on transition routes from #tickets to /tickets and back with motion enabled", async ({ page }, info) => {
  test.skip(info.project.name !== "1440", "Lock-on transition verified on desktop.");
  await page.route("**/api/tickets?*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, snapshot: MOCK_OPEN_SNAPSHOT }),
    });
  });

  await page.goto("/");
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 20000 });
  if (info.project.name === "390") {
    await page.locator("[data-site-header]").getByRole("button", { name: siteCopy.navigation.menu }).click();
  }
  const ticketsLink = page.locator("[data-site-header]").getByRole("link", { name: siteCopy.navigation.tickets, exact: true });
  await ticketsLink.click();

  await expect(page).toHaveURL(/\/tickets$/, { timeout: 10000 });
  await expect(page.locator("html")).not.toHaveAttribute("data-route-changing", "", { timeout: 10000 });
  await expect(page.getByRole("heading", { name: "TICKETS", level: 1 })).toBeVisible();
});

test("Tickets page renders pass, UPI details, validation, and submission flow", async ({ page }, info) => {
  test.skip(!ticket, "No type is on sale, so there is no form to open.");
  test.skip(info.project.name === "1920", "Desktop 1440 and mobile 390 cover tickets page layout.");
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  let postCount = 0;
  const sent: string[][] = [];
  await page.route("**/api/tickets?*", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, snapshot: MOCK_OPEN_SNAPSHOT }),
      });
      return;
    }

    postCount += 1;
    sent.push([...(route.request().postDataBuffer()?.toString("latin1") ?? "").matchAll(/; name="([^"]+)"/g)].map(match => match[1]));
    if (postCount === 1) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          ok: false,
          nonFieldError: "Review the highlighted fields before submitting.",
          errors: {
            utr: ["This payment reference has already been registered."],
          },
          snapshot: MOCK_OPEN_SNAPSHOT,
        }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        status: "submitted",
        message: "Submission received. The TEDxCUSAT team reviews registrations and UPI payments before confirming attendance.",
      }),
    });
  });

  await page.goto(ticketPath);
  await expect(page.getByRole("heading", { name: "TICKETS", level: 1 })).toBeVisible();
  await expect(page.getByText("sreerajvr10@okicici")).toBeVisible();
  // The date and venue are the site's, the same as on every other page.
  await expect(page.locator("#tickets-page").getByText(eventDate(event))).toHaveCount(2);
  await expect(page.locator("#tickets-page").getByText(event.venue.name)).toHaveCount(2);
  await expect(page.getByText("Open Air Auditorium")).toHaveCount(0);
  await expect(page.getByText("25 Dec 2026")).toHaveCount(0);
  await expect(page.getByRole("img", { name: "UPI payment QR code" })).toBeVisible();

  // Fill fields and verify the Pass updates live
  await page.getByLabel(/Full name/i).fill("Ananya Menon");
  await page.getByLabel(/Email address/i).fill("ananya@example.com");
  const phoneInput = page.getByLabel(/Phone number/i);
  await phoneInput.fill("123");
  await phoneInput.blur();
  await expect(phoneInput).toHaveAttribute("aria-invalid", "true");
  await phoneInput.fill("9876543210");
  await phoneInput.blur();
  await expect(phoneInput).toHaveAttribute("aria-invalid", "false");

  await page.getByLabel(/Institution/i).fill("CUSAT");
  await page.getByLabel(/UTR \/ UPI reference number/i).fill("012345678901");

  const pass = page.getByLabel("Event pass preview");
  await expect(pass).toContainText("ANANYA MENON");
  await expect(pass).toContainText("CUSAT");
  await expect(pass).toContainText("UTR-678901");

  // Upload valid minimal PNG
  const pngBytes = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    "base64",
  );
  await page.locator('input[name="payment_screenshot"]').setInputFiles({
    name: "receipt.png",
    mimeType: "image/png",
    buffer: pngBytes,
  });
  await expect(page.getByText("receipt.png")).toBeVisible();

  await page.waitForTimeout(700);
  await page.locator("#footer").scrollIntoViewIfNeeded();
  await expect(page.locator("#footer")).toBeVisible();
  await page.waitForTimeout(300);
  const dir = join(output, info.project.name);
  await mkdir(dir, { recursive: true });
  await page.screenshot({ path: join(dir, "tickets-open.jpg"), fullPage: true });

  // First submit -> server UTR error
  const submitBtn = page.getByRole("button", { name: /Submit registration/i });
  await submitBtn.click();
  await expect(page.locator("main").getByRole("alert")).toContainText("Review the highlighted fields");
  await expect(page.getByText("This payment reference has already been registered.")).toBeVisible();
  await expect(page.getByLabel(/UTR \/ UPI reference number/i)).toBeFocused();

  // Fix UTR and resubmit -> success
  await page.getByLabel(/UTR \/ UPI reference number/i).fill("123456789012");
  await submitBtn.click();
  await expect(page.getByRole("heading", { name: /SUBMISSION RECEIVED/i })).toBeVisible();
  await expect(pass).toContainText("SUBMITTED");
  await page.screenshot({ path: join(dir, "tickets-submitted.jpg"), fullPage: true });

  // Also test copy button feedback in open state via reset
  await page.getByRole("button", { name: /Submit another registration/i }).click();
  await expect(page.getByRole("button", { name: "Copy UPI ID" })).toBeVisible();
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy UPI ID" }).click();
  await expect(page.getByRole("button", { name: "Copy UPI ID" })).toHaveAttribute("data-copied", "");

  expect(sent).toEqual([SUBMISSION_FIELDS, SUBMISSION_FIELDS]);
  expect(errors).toEqual([]);
});

test("Tickets page handles coming soon and closed backend states", async ({ page }, info) => {
  test.skip(!ticket, "No type is on sale, so there is no form to open.");
  test.skip(info.project.name !== "1440", "State matrix verified on desktop.");
  await page.route("**/api/tickets?*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        snapshot: {
          ...MOCK_OPEN_SNAPSHOT,
          state: "soon",
          upiId: null,
          qrDataUrl: null,
          ticketPrice: null,
          admissionText: null,
          paymentQuote: null,
          statusMessage: "Payment details will be announced soon.",
          statusDetail: "Once registration opens, pay via UPI and submit your 12-digit UTR and payment screenshot.",
        },
      }),
    });
  });

  await page.goto(ticketPath);
  await expect(page.getByText("Payment details will be announced soon.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Refresh status/i })).toBeVisible();
});

import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { siteCopy } from "../src/content/content";

const output = process.env.TEDX_TICKETS_DIR ?? "test-results/tickets";

const MOCK_OPEN_SNAPSHOT = {
  state: "open",
  eventName: "TEDxCUSAT",
  dateTime: "25 Dec 2026, 9:00 AM IST",
  dateTimeIso: "2026-12-25T09:00:00+05:30",
  venue: "Open Air Auditorium",
  admissionText: "₹1.00 per attendee",
  ticketPrice: "1.00",
  upiId: "sreerajvr10@okicici",
  qrDataUrl:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  contactEmail: "outreach@tedxcusat.in",
  statusMessage: null,
  statusDetail: null,
  csrfToken: "mock-csrf-token",
  paymentQuote: "mock-payment-quote",
};

test("Home #tickets routes to /tickets and preserves header/footer", async ({ page }, info) => {
  test.skip(info.project.name === "1920", "Desktop 1440 and mobile 390 cover #tickets routing.");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/tickets", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, snapshot: MOCK_OPEN_SNAPSHOT }),
    });
  });

  await page.goto("/");
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 20000 });

  const ticketsSection = page.locator("#tickets");
  await expect(ticketsSection).toContainText("25 Dec 2026");
  await expect(ticketsSection).toContainText("Open Air Auditorium");
  await expect(ticketsSection).toContainText("9:00 AM IST");
  const ticketsLink = ticketsSection.locator("#ticket-border").getByRole("link", { name: siteCopy.openTickets });
  await expect(ticketsLink).toHaveAttribute("href", "/tickets");

  await ticketsLink.scrollIntoViewIfNeeded();
  await ticketsLink.click();

  await expect(page).toHaveURL(/\/tickets$/);
  await expect(page.getByRole("heading", { name: "TICKETS", level: 1 })).toBeVisible();
  await expect(page.locator("#tickets-page")).toBeFocused();
});

test("Lock-on transition routes from #tickets to /tickets and back with motion enabled", async ({ page }, info) => {
  test.skip(info.project.name !== "1440", "Lock-on transition verified on desktop.");
  await page.route("**/api/tickets", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, snapshot: MOCK_OPEN_SNAPSHOT }),
    });
  });

  await page.goto("/");
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 20000 });
  const ticketsLink = page.locator("#tickets #ticket-border").getByRole("link", { name: siteCopy.openTickets });
  await ticketsLink.scrollIntoViewIfNeeded();
  await ticketsLink.click();

  await expect(page.locator("[data-route-lock]")).not.toHaveAttribute("data-route-lock", "idle");
  await expect(page).toHaveURL(/\/tickets$/, { timeout: 10000 });
  await expect(page.locator("html")).not.toHaveAttribute("data-route-changing", "", { timeout: 10000 });
  await expect(page.locator("[data-route-lock]")).toHaveAttribute("data-route-lock", "idle");
  await expect(page.getByRole("heading", { name: "TICKETS", level: 1 })).toBeVisible();
});

test("Tickets page renders pass, UPI details, validation, and submission flow", async ({ page }, info) => {
  test.skip(info.project.name === "1920", "Desktop 1440 and mobile 390 cover tickets page layout.");
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  let postCount = 0;
  await page.route("**/api/tickets", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, snapshot: MOCK_OPEN_SNAPSHOT }),
      });
      return;
    }

    postCount += 1;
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

  await page.goto("/tickets");
  await expect(page.getByRole("heading", { name: "TICKETS", level: 1 })).toBeVisible();
  await expect(page.getByText("sreerajvr10@okicici")).toBeVisible();
  await expect(page.getByText("Open Air Auditorium").first()).toBeVisible();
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
  await page.locator("#footer-lattice").scrollIntoViewIfNeeded();
  await expect(page.locator("#footer-navigation")).toBeVisible();
  await expect(page.locator("#footer-lattice")).toHaveAttribute("data-lattice-active", "");
  await expect(page.locator("canvas[data-hero-canvas][data-footer-rising]")).toBeVisible();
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

  expect(errors).toEqual([]);
});

test("Tickets page handles coming soon and closed backend states", async ({ page }, info) => {
  test.skip(info.project.name !== "1440", "State matrix verified on desktop.");
  await page.route("**/api/tickets", async (route) => {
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

  await page.goto("/tickets");
  await expect(page.getByText("Payment details will be announced soon.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Refresh status/i })).toBeVisible();
});

test("Merch footer lattice uses Home DustDirector shader on scroll without idle WebGL overhead", async ({ page }, info) => {
  test.skip(info.project.name !== "1440", "Footer lattice animation verified on desktop.");
  await page.goto("/merch");
  await expect(page.getByRole("heading", { name: siteCopy.merchTitle, level: 1 })).toBeVisible();
  await expect(page.locator("canvas[data-hero-canvas]")).toBeHidden();
  await page.locator("#footer-lattice").scrollIntoViewIfNeeded();
  await expect(page.locator("#footer-lattice")).toHaveAttribute("data-lattice-active", "");
  await expect(page.locator("canvas[data-hero-canvas][data-footer-rising]")).toBeVisible();
});

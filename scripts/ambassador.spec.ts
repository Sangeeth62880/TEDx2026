import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test } from "@playwright/test";
import { ticketTypes } from "../src/config/tickets";
import { getTicketStatus } from "../src/lib/ticketTypes";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import {
  extractAmbassadorCookies,
  parseAmbassadorHtml,
} from "../src/lib/ambassadorBackend";
import { readBackend } from "../src/lib/ticketsBackend";

const output = process.env.TEDX_AMBASSADOR_DIR ?? "test-results/ambassador";

const MOCK_UNAUTH = {
  state: "unauthenticated",
  eventName: "TEDxCUSAT",
  contactEmail: "outreach@tedxcusat.in",
  oauthConfigured: true,
  csrfToken: null,
  messages: [],
  ambassador: null,
  onboarding: null,
};

const MOCK_UNAUTH_NO_OAUTH = {
  ...MOCK_UNAUTH,
  oauthConfigured: false,
};

const MOCK_ONBOARDING = {
  state: "onboarding",
  eventName: "TEDxCUSAT",
  contactEmail: "outreach@tedxcusat.in",
  oauthConfigured: true,
  csrfToken: "mock-csrf",
  messages: [],
  ambassador: null,
  onboarding: {
    signedInAs: "meera@example.com",
    nonFieldError: null,
    fieldError: null,
  },
};

const MOCK_DASHBOARD = {
  state: "dashboard",
  eventName: "TEDxCUSAT",
  contactEmail: "outreach@tedxcusat.in",
  oauthConfigured: true,
  csrfToken: "mock-csrf",
  messages: [{ kind: "status", text: "Your ambassador account is ready." }],
  ambassador: {
    fullName: "Meera Nair",
    email: "meera@example.com",
    type: "ca",
    typeLabel: "Campus Ambassador",
    referralCode: "ca-1a2b3c4d",
    referralLink: "https://tedxcusat-registration.onrender.com/?ref=ca-1a2b3c4d",
    isActive: true,
    awaitingApproval: false,
    stats: {
      total: 12,
      verified: 8,
      pending: 4,
    },
    leaderboard: {
      entries: [
        { rank: 1, name: "Test Ambassador One", verified: 11, you: false },
        { rank: 2, name: "Meera Nair", verified: 8, you: true },
        { rank: 2, name: "Test Ambassador Three", verified: 8, you: false },
      ],
      own: null as null | { rank: number; name: string; verified: number; you: boolean },
    },
  },
  onboarding: null,
};

test("Ambassador HTML parser handles unauthenticated, onboarding, dashboard, and cookies", async ({}, info) => {
  test.skip(info.project.name !== "1440", "Unit parser check runs once.");

  const unauth = parseAmbassadorHtml(`
    <title>Ambassador Program · TEDxCUSAT</title>
    <div class="notice notice-pending" role="status">Google OAuth is not configured yet.</div>
    <section class="panel ambassador-tracks"></section>
    <footer><p>TEDxCUSAT</p><a href="mailto:outreach@tedxcusat.in">Contact</a></footer>
  `);
  expect(unauth.state).toBe("unauthenticated");
  expect(unauth.oauthConfigured).toBe(false);
  expect(parseAmbassadorHtml("<p>Google sign-in is not available right now. Please check back later.</p>").oauthConfigured).toBe(false);
  expect(unauth.contactEmail).toBe("outreach@tedxcusat.in");

  const onboarding = parseAmbassadorHtml(`
    <section class="panel ambassador-onboarding">
      <h2 id="onboarding-title">Choose your ambassador track</h2>
      <p>Signed in as arjun@example.com. Select a track to generate your referral code.</p>
      <form method="post" class="ambassador-track-form">
        <input type="hidden" name="csrfmiddlewaretoken" value="tok-abc">
        <ul class="errorlist"><li>This field is required.</li></ul>
      </form>
    </section>
  `);
  expect(onboarding.state).toBe("onboarding");
  expect(onboarding.csrfToken).toBe("tok-abc");
  expect(onboarding.onboarding?.signedInAs).toBe("arjun@example.com");
  expect(onboarding.onboarding?.fieldError).toBe("This field is required.");

  const dashboard = parseAmbassadorHtml(`
    <div class="notice notice-status" role="status">Your ambassador account is ready.</div>
    <section class="panel ambassador-dashboard">
      <p class="ambassador-meta">
        <span class="badge badge-open">Active</span>
        <span class="badge">First Year Ambassador</span>
      </p>
      <h2 id="dashboard-title">Arjun Das</h2>
      <p class="ambassador-email">arjun@example.com</p>
      <input type="hidden" name="csrfmiddlewaretoken" value="tok-dash">
      <div class="stats-grid ambassador-stats">
        <div class="panel stat-card"><span class="stat-label">Total referrals</span><strong data-referral-total>7</strong></div>
        <div class="panel stat-card"><span class="stat-label">Verified</span><strong>5</strong></div>
        <div class="panel stat-card"><span class="stat-label">Pending review</span><strong>2</strong></div>
      </div>
      <code id="ambassador-code">fy-9988aabb</code>
      <code id="ambassador-link" class="share-link-code">https://tedxcusat-registration.onrender.com/?ref=fy-9988aabb</code>
      <script id="ambassador-leaderboard" type="application/json">{"entries": [{"rank": 1, "name": "A \\u003Cb\\u003E", "verified": 6, "you": false}], "own": {"rank": 12, "name": "Arjun Das", "verified": 5, "you": true}}</script>
    </section>
  `);
  expect(dashboard.state).toBe("dashboard");
  expect(dashboard.messages).toEqual([{ kind: "status", text: "Your ambassador account is ready." }]);
  expect(dashboard.ambassador?.type).toBe("fy");
  expect(dashboard.ambassador?.isActive).toBe(true);
  expect(dashboard.ambassador?.referralCode).toBe("fy-9988aabb");
  expect(dashboard.ambassador?.stats).toEqual({ total: 7, verified: 5, pending: 2 });

  expect(dashboard.ambassador?.leaderboard).toEqual({
    entries: [{ rank: 1, name: "A <b>", verified: 6, you: false }],
    own: { rank: 12, name: "Arjun Das", verified: 5, you: true },
  });
  expect(dashboard.ambassador?.awaitingApproval).toBe(false);
  const awaiting = parseAmbassadorHtml(`<p class="ambassador-meta"><span class="badge badge-pending"> Inactive </span><span class="badge">First Year Ambassador</span></p>
    <h2 id="dashboard-title">Arjun Das</h2><div class="notice notice-pending" role="status" data-awaiting-approval>Waiting</div>`);
  expect(awaiting.ambassador).toMatchObject({ type: "fy", isActive: false, awaitingApproval: true, leaderboard: null });
  const older = parseAmbassadorHtml('<h2 id="dashboard-title">Arjun Das</h2>');
  expect(older.ambassador?.leaderboard).toBeNull();

  const headers = new Headers();
  headers.append("set-cookie", "sessionid=abc123; HttpOnly; Path=/; SameSite=Lax");
  headers.append("set-cookie", "csrftoken=xyz789; Path=/; SameSite=Lax");
  headers.append("set-cookie", 'messages=""; Max-Age=0; Path=/');
  expect(extractAmbassadorCookies(headers)).toEqual({
    sessionId: "abc123",
    csrfToken: "xyz789",
    messages: null,
  });
});

const portals = [
  { track: "ca", path: "/campus-ambassador", title: "CAMPUS", other: "/first-year-ambassador", otherLink: "First Year portal" },
  { track: "fy", path: "/first-year-ambassador", title: "FIRST YEAR", other: "/campus-ambassador", otherLink: "Campus portal" },
];

for (const { track, path, title, other, otherLink } of portals) {
  test(`${path} signs in to its own track only`, async ({ page }, info) => {
    test.skip(info.project.name === "1920", "Desktop 1440 and mobile 390 cover ambassador layout.");
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    let snapshot: object = MOCK_UNAUTH;
    await page.route("**/api/ambassador", (route) => route.fulfill({ json: { ok: true, snapshot } }));

    await page.goto(path);
    await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Continue with Google" })).toHaveAttribute("href", `/api/ambassador/oauth/login?type=${track}`);
    await expect(page.getByRole("link", { name: "Sign in with Google" })).toHaveAttribute("href", `/api/ambassador/oauth/login?from=${track}`);
    await expect(page.getByRole("link", { name: otherLink })).toHaveAttribute("href", other);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    await page.waitForTimeout(700);
    const dir = join(output, info.project.name);
    await mkdir(dir, { recursive: true });
    await page.screenshot({ path: join(dir, `${track}-sign-in.jpg`), fullPage: true });

    snapshot = MOCK_UNAUTH_NO_OAUTH;
    await page.reload();
    await expect(page.getByText(/Google OAuth is not configured yet/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue with Google" })).toBeDisabled();
    expect(errors).toEqual([]);
  });

  test(`${path} shows its dashboard and leaderboard, and sends the other track away`, async ({ page }, info) => {
    test.skip(info.project.name === "1920", "Desktop 1440 and mobile 390 cover ambassador layout.");
    const ambassador = {
      ...MOCK_DASHBOARD.ambassador,
      type: track,
      typeLabel: track === "ca" ? "Campus Ambassador" : "First Year Ambassador",
      referralCode: `${track}-1a2b3c4d`,
    };
    let snapshot: object = { ...MOCK_DASHBOARD, messages: [], ambassador: { ...ambassador, leaderboard: { ...ambassador.leaderboard, own: { rank: 14, name: "Below Ten", verified: 1, you: true } } } };
    await page.route("**/api/ambassador", (route) => route.fulfill({ json: { ok: true, snapshot } }));

    await page.goto(path);
    const board = page.getByRole("region", { name: `${title} LEADERBOARD` });
    await expect(board.getByRole("row")).toHaveCount(5);
    await expect(board.getByRole("row").nth(1)).toContainText("Test Ambassador One");
    await expect(board.getByRole("row").last()).toContainText("14");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.waitForTimeout(700);
    const dir = join(output, info.project.name);
    await mkdir(dir, { recursive: true });
    await page.screenshot({ path: join(dir, `${track}-dashboard.jpg`), fullPage: true });

    snapshot = { ...MOCK_DASHBOARD, ambassador: { ...ambassador, leaderboard: { entries: [], own: null } } };
    await page.reload();
    await expect(board).toContainText("No verified referrals yet.");

    snapshot = { ...MOCK_DASHBOARD, ambassador: { ...ambassador, leaderboard: null } };
    await page.reload();
    await expect(board).toContainText("unavailable");

    snapshot = { ...MOCK_DASHBOARD, messages: [], ambassador: { ...ambassador, isActive: false, awaitingApproval: true, stats: { total: 0, verified: 0, pending: 0 }, leaderboard: null } };
    await page.reload();
    await expect(page.getByText(/Waiting for approval/)).toBeVisible();
    await expect(board).toHaveCount(0);
    await expect(page.getByText(ambassador.referralCode)).toHaveCount(0);
    await page.waitForTimeout(700);
    await page.screenshot({ path: join(dir, `${track}-awaiting.jpg`) });

    snapshot = { ...MOCK_DASHBOARD, ambassador: { ...ambassador, type: track === "ca" ? "fy" : "ca" } };
    await page.reload();
    await expect(page.getByRole("link", { name: `Open ${otherLink}` })).toHaveAttribute("href", other);
    await expect(board).toHaveCount(0);
    await expect(page.locator("[data-referral-total]")).toHaveCount(0);
  });
}

test("Reads wait for a sleeping backend to wake up", async ({}, info) => {
  test.skip(info.project.name !== "1440", "Runs once.");
  const answers = [502, 429, 200, 502, 404];
  const server = createServer((_, response) => { response.statusCode = answers.shift() ?? 502; response.end("x"); });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  try {
    expect((await readBackend(url, {}, 5_000, 20)).status).toBe(200);
    expect((await readBackend(url, {}, 5_000, 20)).status).toBe(404);
    expect((await readBackend(url, {}, 200, 20)).status).toBe(502);
  } finally {
    server.close();
  }
});

test("Other sites cannot post to the ambassador API, and pages cannot be framed", async ({ request }, info) => {
  test.skip(info.project.name !== "1440", "Server check runs once.");
  for (const path of ["/api/ambassador", "/api/ambassador/logout"]) {
    for (const headers of [{ Origin: "https://evil.example" }, {} as Record<string, string>]) {
      expect((await request.post(path, { headers, data: {} })).status()).toBe(403);
    }
  }
  const away = await request.get("/api/ambassador/oauth/callback?state=x", {
    headers: { "X-Forwarded-Host": "evil.example", Cookie: "tedx_amb_track=ca" }, maxRedirects: 0,
  });
  expect(away.headers().location).toMatch(/^\/campus-ambassador/);
  if (process.env.TEDX_PLAYWRIGHT_SERVER === "production") {
    expect((await request.get("/coupons")).headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  }
});

test("Ambassador onboarding transitions to dashboard, copies links, and signs out", async ({ page }, info) => {
  test.skip(info.project.name === "1920", "Desktop 1440 and mobile 390 cover ambassador dashboard.");
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.route("**/api/ambassador", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, snapshot: MOCK_ONBOARDING }),
      });
      return;
    }
    const body = JSON.parse(route.request().postData() || "{}");
    expect(body.ambassador_type).toBe("ca");
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, snapshot: MOCK_DASHBOARD }),
    });
  });

  await page.route("**/api/ambassador/logout", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, snapshot: MOCK_UNAUTH }),
    });
  });

  await page.goto("/campus-ambassador");
  await expect(page.getByRole("heading", { name: /CREATE YOUR ACCOUNT/i })).toBeVisible();
  await expect(page.getByText("meera@example.com")).toBeVisible();

  await page.getByRole("button", { name: "Create Campus account" }).click();
  await expect(page.getByRole("heading", { name: "Meera Nair" })).toBeVisible();
  await expect(page.getByText("ca-1a2b3c4d").first()).toBeVisible();
  await expect(page.locator("[data-referral-total]")).toHaveText("12");
  await expect(page.getByText("Your ambassador account is ready.")).toBeVisible();
  await expect(page.getByRole("link", { name: /Open tickets page/i })).toHaveAttribute(
    "href",
    "/tickets?ref=ca-1a2b3c4d",
  );

  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy referral code" }).click();
  await expect(page.getByRole("button", { name: "Copy referral code" })).toHaveAttribute("data-copied", "");

  await page.waitForTimeout(700);
  const dir = join(output, info.project.name);
  await mkdir(dir, { recursive: true });
  await page.screenshot({ path: join(dir, "onboarded-dashboard.jpg"), fullPage: true });

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: /01 \/ CAMPUS AMBASSADOR/i })).toBeVisible();

  expect(errors).toEqual([]);
});

test("Tickets page prefills ?ref= query parameter from ambassador link", async ({ page }, info) => {
  test.skip(info.project.name !== "1440", "Prefill check runs on desktop.");
  test.skip(!ticketTypes.some(type => getTicketStatus(type, Date.now()) === "open"), "No type is on sale, so there is no form to open.");
  await page.route("**/api/tickets", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        snapshot: {
          state: "open",
          eventName: "TEDxCUSAT",
          dateTime: "25 Dec 2026, 9:00 AM IST",
          dateTimeIso: "2026-12-25T09:00:00+05:30",
          venue: "Open Air Auditorium",
          admissionText: "₹1.00 per attendee",
          ticketPrice: "1.00",
          upiId: "tedx@bank",
          qrDataUrl: null,
          contactEmail: "outreach@tedxcusat.in",
          statusMessage: null,
          statusDetail: null,
          csrfToken: "mock-csrf",
          paymentQuote: "mock-quote",
        },
      }),
    });
  });

  await page.goto("/tickets?ref=ca-1a2b3c4d");
  // The code follows the visitor from the cards to the form.
  await page.getByRole("link", { name: "Buy" }).first().click();
  await expect(page.getByLabel(/Referral code/i)).toHaveValue("ca-1a2b3c4d");
});

test("The footer leaves Ambassadors out, and /ambassador still opens by its address", async ({ page }, info) => {
  test.skip(info.project.name !== "1440", "Footer nav check runs on desktop.");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/ambassador", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, snapshot: MOCK_UNAUTH }),
    });
  });

  await page.goto("/");
  await expect(page.locator(".calibration")).toHaveCount(0, { timeout: 20000 });
  const links = page.locator("#footer").getByRole("navigation").getByRole("link");
  await expect(links).toHaveText(["About", "Journey", "Speakers", "Team", "Merch"]);
  await page.goto("/ambassador");
  await expect(page.getByRole("heading", { name: "AMBASSADOR", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open First Year portal" })).toHaveAttribute("href", "/first-year-ambassador");
  await page.getByRole("link", { name: "Open Campus portal" }).click();
  await expect(page.getByRole("heading", { name: "CAMPUS", level: 1 })).toBeVisible();
});

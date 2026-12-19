import { expect, test, type Page } from "@playwright/test";
import { members, teamGroups, teamPage } from "../src/data/team";
import { enterExperience } from "./intro";

const idle = (page: Page) => expect(page.locator("html:not([data-route-changing]):not([data-loading])")).toHaveCount(1, { timeout: 20000 });
const nav = (page: Page, name: string) => page.locator("[data-nav-rail] nav").first().getByRole("link", { name, exact: true });
const triggers = (page: Page) => page.evaluate(() => new Promise<number>(resolve =>
  window.dispatchEvent(new CustomEvent("perf:scroll-triggers", { detail: (all: unknown[]) => resolve(all.length) }))));
const topOf = (page: Page, id: string) => page.locator("#" + id).evaluate(node => node.getBoundingClientRect().top);
const home = async (page: Page) => { await page.goto("/?perf&quality=low"); await enterExperience(page); await idle(page); };

/** Logs every phase of the route dust with how long it played, and what Team shows while it is still covered. */
const record = (page: Page) => page.evaluate(() => {
  const dust = document.querySelector<HTMLElement>("canvas[data-route-dust]")!;
  const log: string[] = [], held: unknown[] = [];
  const photosInView = () => {
    const photos = [...document.querySelectorAll("[data-photo]")].filter(photo => photo.getBoundingClientRect().top < innerHeight);
    return photos.length > 0 && photos.every(photo => getComputedStyle(photo).opacity === "1" && photo.querySelector("img")!.naturalWidth > 0);
  };
  Object.assign(window, { routeLog: log, teamHeld: held });
  new MutationObserver(() => {
    const phase = dust.dataset.routeDust!;
    if (log.at(-1)?.split(" ")[0] === phase) return;
    log.push(phase === "cover" || phase === "reveal" ? phase : `${phase} ${dust.dataset.dustElapsed}`);
    const total = document.querySelector("[data-team-total]");
    if (phase === "reveal" && total) held.push([total.textContent, getComputedStyle(total).animationPlayState, photosInView()]);
  }).observe(dust, { attributeFilter: ["data-route-dust"] });
});
const recorded = (page: Page) => page.evaluate(() => {
  const { routeLog, teamHeld } = window as unknown as { routeLog: string[]; teamHeld: unknown[] };
  return { log: routeLog, held: teamHeld };
});
/** A 600 ms cover and a 700 ms reveal, or 150 ms each on Back and Forward. Merch and Tickets then keep their own calm dust. */
const dustTrip = (path: string, quick = false) => {
  const rest = path === "/merch" || path === "/tickets" ? "ambient" : "idle";
  return ["cover", `covered ${quick ? 150 : 600}`, "reveal", `${rest} ${quick ? 150 : 700}`];
};

test.beforeEach(({}, info) => { test.skip(info.project.name !== "1440", "Desktop only."); });

test("TEAM opens through the dust and Back restores the home scroll", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  page.on("pageerror", error => errors.push(error.message));
  await home(page);
  await expect(page.locator("main #team")).toHaveCount(0);
  const before = await triggers(page);
  const target = await page.locator("#past-speakers").evaluate(node => Math.round(node.getBoundingClientRect().top + scrollY + 120));
  await page.evaluate(y => scrollTo({ top: y, behavior: "instant" }), target);
  await page.waitForTimeout(400);
  // Scroll up a little so the header returns.
  await page.mouse.move(700, 500);
  await page.mouse.wheel(0, -60);
  await page.waitForTimeout(1500);
  const left = await page.evaluate(() => scrollY);
  await expect(nav(page, "Team")).toHaveAttribute("href", "/team");
  await record(page);
  await nav(page, "Team").click();
  await expect(page).toHaveURL(/\/team$/);
  await idle(page);
  await expect(nav(page, "Team")).toHaveAttribute("aria-current", "location");
  await expect(page).toHaveTitle(teamPage.title);
  await expect(page.locator("[data-team-total]")).toHaveText(String(members.length));
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.goBack();
  await idle(page);
  expect(Math.abs(await page.evaluate(() => scrollY) - left)).toBeLessThanOrEqual(1);
  await expect.poll(() => triggers(page)).toBe(before);
  await page.goForward();
  await idle(page);
  await page.goBack();
  await idle(page);
  await expect.poll(() => triggers(page)).toBe(before);
  expect((await recorded(page)).log).toEqual([dustTrip("/team"), dustTrip("/", true), dustTrip("/team", true), dustTrip("/", true)].flat());
  expect(errors).toEqual([]);
});

// Merch to Tickets is the reference: every leg with Team in it must log the same trip.
for (const [from, to, link] of [
  ["/merch", "/tickets", "Tickets"], ["/", "/team", "Team"], ["/team", "/", "TEDxCUSAT"], ["/team", "/#speakers", "Speakers"],
  ["/team", "/merch", "Merch"], ["/merch", "/team", "Team"], ["/tickets", "/team", "Team"], ["/team", "/tickets", "Tickets"],
  ["/merch", "/team", "footer Team"],
] as const) test(`${from} to ${to} by the ${link} link plays the shared dust`, async ({ page }) => {
  const errors: string[] = [];
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/api/tickets", route => route.fulfill({ json: { ok: true, snapshot: {
    state: "closed", eventName: "TEDxCUSAT", dateTime: null, dateTimeIso: null, venue: null, admissionText: null, ticketPrice: null, upiId: null,
    qrDataUrl: null, contactEmail: "outreach@tedxcusat.in", statusMessage: null, statusDetail: null, csrfToken: null, paymentQuote: null } } }));
  if (from === "/") await home(page);
  else { await page.goto(from); await page.waitForTimeout(600); }
  await record(page);
  const header = page.locator("[data-site-header]");
  await (link === "footer Team" ? page.locator("footer").getByRole("link", { name: "Team", exact: true })
    : header.getByRole("link", { name: link, exact: true })).click();
  await expect(page).toHaveURL(new RegExp(to.replace("/", "\\/") + "$"));
  await idle(page);
  const { log, held } = await recorded(page);
  expect(log).toEqual(dustTrip(to));
  // The photos are in place before the dust clears. Team's header entrance waits for it, then runs.
  expect(held).toEqual(to === "/team" ? [["00", "paused", true]] : []);
  if (to === "/team") {
    await expect(page.locator("[data-team-total]")).toHaveText(String(members.length));
    // Groups further down still reveal their tiles on the way.
    await expect(page.locator("#tech")).not.toHaveAttribute("data-seen");
    await page.locator("#tech").scrollIntoViewIfNeeded();
    await expect(page.locator("#tech")).toHaveAttribute("data-seen", "");
    await expect(page.locator("#tech [data-photo]").last()).toHaveCSS("opacity", "1");
  }
  expect(errors).toEqual([]);
});

for (const [name, id] of [["About", "about"], ["Journey", "journey"], ["Speakers", "speakers"]] as const)
  test(`${name} lands on its home section from Team`, async ({ page }) => {
    await page.goto("/team?perf");
    await page.waitForTimeout(400);
    await nav(page, name).click();
    await expect(page).toHaveURL(new RegExp(`/#${id}$`));
    await idle(page);
    await page.waitForTimeout(600);
    // Speakers holds a full screen and is reached once its reveal has finished.
    if (id === "speakers") expect(await page.locator("#speakers > div").first().evaluate(node => [node.getBoundingClientRect().top, node.style.clipPath])).toEqual([0, ""]);
    else expect(Math.abs(await topOf(page, id) - 81)).toBeLessThanOrEqual(2);
    if (id !== "about") await expect(page.locator(".pin-spacer #journey")).toHaveCount(1);
    await expect(page.locator(".calibration")).toHaveCount(0);
  });

test("A direct visit skips the overlay; names and roles always show; hover colours one tile; the index follows the page", async ({ page }) => {
  await page.addInitScript(() => addEventListener("DOMContentLoaded", () => {
    const sheet = document.querySelector<HTMLElement>("canvas[data-route-dust]")!;
    new MutationObserver(() => { if (sheet.dataset.routeDust !== "idle") document.documentElement.dataset.overlayPlayed = ""; }).observe(sheet, { attributeFilter: ["data-route-dust"] });
  }));
  await page.goto("/team");
  await page.waitForTimeout(1500);
  await expect(page.locator("html")).not.toHaveAttribute("data-overlay-played", "");
  const index = page.getByRole("navigation", { name: teamPage.index });
  await expect(index.getByRole("link")).toHaveCount(teamGroups.length);
  for (const { id } of teamGroups) {
    await index.locator(`a[href="#${id}"]`).click();
    await expect(index.locator('[aria-current="true"]')).toHaveAttribute("href", "#" + id, { timeout: 4000 });
    await expect.poll(async () => Math.abs(await topOf(page, id) - 79)).toBeLessThanOrEqual(2);
  }
  await index.locator('a[href="#tech"]').click();
  await page.waitForTimeout(1300);
  const tiles = page.locator("#team [data-team-group] li");
  await expect(tiles).toHaveCount(members.length);
  // The caption sits under the photo, not over it, with or without the mouse on the tile.
  const look = () => tiles.evaluateAll(nodes => nodes.map(node => {
    const photo = node.querySelector("[data-photo]")!, image = photo.querySelector("img"), caption = node.firstElementChild!.lastElementChild!;
    const [name, role] = [...caption.children].map(line => getComputedStyle(line));
    return {
      below: caption.getBoundingClientRect().top >= photo.parentElement!.getBoundingClientRect().bottom - 1,
      opacity: [node.firstElementChild!, caption].map(part => getComputedStyle(part).opacity),
      mono: name.fontFamily === role.fontFamily,
      frame: getComputedStyle(photo.parentElement!).opacity,
      cross: getComputedStyle(photo.nextElementSibling!).opacity,
      text: [...caption.children].every(line => line.textContent!.trim()),
      filter: image ? getComputedStyle(image).filter : "grayscale(1) contrast(1.06)",
    };
  }));
  const still = { below: true, opacity: ["1", "1"], mono: true, frame: "1", cross: "0", text: true, filter: "grayscale(1) contrast(1.06)" };
  expect(await look()).toEqual(members.map(() => still));
  await page.locator("#tech li").nth(1).hover();
  const inTech = await tiles.evaluateAll(nodes => nodes.map(node => Boolean(node.closest("#tech")))), hovered = inTech.indexOf(true) + 1;
  await expect.poll(look).toEqual(inTech.map((dimmed, i) => i === hovered
    ? { ...still, cross: "1", filter: "grayscale(0) contrast(1)" }
    : { ...still, frame: dimmed ? "0.7" : "1" }));
  await page.mouse.move(2, 400);
  await expect.poll(look).toEqual(members.map(() => still));
});

test("Reduced motion fades between the pages without the dust", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?quality=low");
  await idle(page);
  await expect(page.locator(".calibration")).toHaveCount(0);
  await nav(page, "Team").click();
  await expect(page).toHaveURL(/\/team$/);
  await idle(page);
  await expect(page.locator("canvas[data-route-dust]")).toHaveAttribute("data-route-dust", "idle");
  await expect(page.locator("[data-team-total]")).toHaveText(String(members.length));
  await expect(page.locator("#faculty [data-photo]").first()).toHaveCSS("opacity", "1");
});

test("The names and photos render without scripting", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(baseURL + "/team");
  await expect(page.locator("#team").getByRole("img")).toHaveCount(members.length);
  await expect(page.locator("#tech [data-photo]").first()).toHaveCSS("opacity", "1");
  await context.close();
});

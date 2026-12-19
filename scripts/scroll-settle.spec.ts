import { expect, test, type Page } from "@playwright/test";
import { scrollSettle as config } from "../src/config/scrollSettle";
import { enterExperience } from "./intro";

test.describe.configure({ mode: "parallel" });
// Scrolling only: the static hero keeps software rendering from distorting the timing.
test.use({ launchOptions: { args: ["--disable-3d-apis"] } });
test.beforeEach(({}, info) => { test.skip(info.project.name === "390" && !info.title.includes("Touch"), "Desktop behaviour"); });

const errors = new WeakMap<Page, string[]>();
async function open(page: Page, path = "/?perf") {
  const list: string[] = [];
  errors.set(page, list);
  page.on("pageerror", error => list.push(error.message));
  page.on("console", message => { if (message.type() === "error" && !/Failed to load resource|requires WebGL 2/.test(message.text())) list.push(message.text()); });
  await page.goto(path);
  await enterExperience(page);
  await page.mouse.move(700, 450);
  await page.waitForTimeout(400);
}
test.afterEach(({ page }) => { expect(errors.get(page) ?? []).toEqual([]); });

const at = (page: Page) => page.evaluate(() => scrollY);
const topOf = (page: Page, id: string) => page.evaluate(name => document.getElementById(name)!.getBoundingClientRect().top + scrollY, id);
const triggers = (page: Page) => page.evaluate(() => {
  let found: unknown[] = [];
  window.dispatchEvent(new CustomEvent("perf:scroll-triggers", { detail: (all: unknown[]) => { found = all; } }));
  return found.length;
});
/** Programmatic, so it never leads to a settle by itself. */
async function place(page: Page, y: number) {
  await page.evaluate(top => window.scrollTo({ top, behavior: "instant" }), y);
  await page.waitForTimeout(650);
}
/** Scrolls by wheel, in steps of at most 60 px. */
async function wheel(page: Page, distance: number) {
  const steps = Math.ceil(Math.abs(distance) / 60);
  for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, distance / steps); await page.waitForTimeout(40); }
}
/** One wheel event per frame, as a trackpad sends them. */
async function roll(page: Page, step: number, count: number) {
  await page.evaluate(async ([delta, steps]) => {
    for (let i = 0; i < steps; i++) {
      document.body.dispatchEvent(new WheelEvent("wheel", { deltaY: delta, bubbles: true, cancelable: true }));
      await new Promise(requestAnimationFrame);
    }
  }, [step, count]);
}
async function rest(page: Page) {
  let last = -1, same = 0;
  for (let i = 0; i < 60 && same < 7; i++) { await page.waitForTimeout(100); const y = await at(page); same = y === last ? same + 1 : 0; last = y; }
  return last;
}
/** The rest positions, worked out from the layout alone. */
async function rests(page: Page) {
  const vh = page.viewportSize()!.height;
  const [about, speakers, countdown, past, footer] = await Promise.all(["about", "speakers", "countdown", "past-speakers", "footer"].map(id => topOf(page, id)));
  const journey = about + vh, last = await page.evaluate(() => document.querySelectorAll("#journey [data-frame]").length - 1);
  const slots = await page.locator("[data-speaker-item]").count();
  return { about, journey, journeyEnd: journey + last * vh / 2, speakers, speakersEnd: speakers + (slots - 1) * vh / 2, countdown, past, footer };
}

test("Stopping just before or just after a section's start rests it full screen, without overshoot", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  const count = await triggers(page), points = await rests(page);
  for (const [name, point] of Object.entries(points)) for (const side of [-1, 1]) {
    // Inside a pin the section keeps its own behaviour.
    if (side > 0 && (name === "journey" || name === "speakers") || side < 0 && name.endsWith("End")) continue;
    // The page ends at the footer.
    if (side > 0 && name === "footer") continue;
    await place(page, point + side * 300);
    await wheel(page, -side * 200);
    await page.evaluate(() => {
      const path: number[][] = (window as unknown as { path: number[][] }).path = [];
      const note = () => { path.push([performance.now(), scrollY]); if (path.length < 200) requestAnimationFrame(note); };
      note();
    });
    expect(Math.abs(await rest(page) - point), `${name} from ${side < 0 ? "above" : "below"}`).toBeLessThanOrEqual(1);
    const path = await page.evaluate(() => (window as unknown as { path: number[][] }).path);
    for (const [, y] of path) expect((y - point) * side, `${name} overshoot`).toBeGreaterThanOrEqual(-1);
    for (let i = 1; i < path.length; i++) expect(Math.abs(path[i][1] - path[i - 1][1]) / Math.max(16, path[i][0] - path[i - 1][0]), `${name} snapped, px per ms`).toBeLessThan(1.5);
  }
  expect(await triggers(page)).toBe(count);
});

test("A fling runs from the top to the footer without stopping", async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const path: number[][] = (window as unknown as { path: number[][] }).path = [];
    const note = () => { path.push([performance.now(), scrollY]); requestAnimationFrame(note); };
    note();
  });
  const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  await roll(page, 240, 60);
  expect(await rest(page)).toBeGreaterThanOrEqual(Math.floor(end));
  const path = await page.evaluate(() => (window as unknown as { path: number[][] }).path);
  const moving = path.filter(([, y]) => y > 400 && y < end - 400);
  expect(moving.length).toBeGreaterThan(20);
  // Every frame keeps moving, and by a good distance.
  for (let i = 1; i < moving.length; i++) expect(moving[i][1] - moving[i - 1][1]).toBeGreaterThan(10);
});

test("A slow or medium scroll on its way to the footer stops at Past speakers, and only a fling passes", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  const { past, footer } = await rests(page), vh = page.viewportSize()!.height;
  const speed = async (action: () => Promise<void>) => {
    await page.evaluate(() => {
      const path: number[][] = (window as unknown as { path: number[][] }).path = [];
      const note = () => { path.push([performance.now(), scrollY]); if (path.length < 400) requestAnimationFrame(note); };
      note();
    });
    await action();
    const end = await rest(page);
    return { end, path: await page.evaluate(() => (window as unknown as { path: number[][] }).path) };
  };
  // Trackpad-like steps per frame: each gesture alone would end well past the section.
  for (const [name, step, count] of [["slow", 8, 110], ["medium", 20, 44]] as const) {
    await place(page, past - 500);
    const { end, path } = await speed(() => roll(page, step, count));
    expect(Math.abs(end - past), `${name} scroll`).toBeLessThanOrEqual(1);
    expect(Math.max(...path.map(([, y]) => y)), `${name} scroll overshoots`).toBeLessThanOrEqual(past + 1);
  }
  // The next gesture goes on at once, and the footer is a stop of its own.
  await page.waitForTimeout(250);
  const from = await at(page);
  await roll(page, 12, 5);
  expect(await at(page) - from, "leaving is immediate").toBeGreaterThan(8);
  await place(page, past + vh * .3);
  await wheel(page, vh * .55);
  expect(Math.abs(await rest(page) - footer)).toBeLessThanOrEqual(1);
  // Never held for long: the same steady scroll gets through by itself.
  await place(page, past - 200);
  await roll(page, 8, 200);
  expect(await at(page)).toBeGreaterThan(past + 100);
  // Turning back takes over during the glide.
  await place(page, past - 300);
  await roll(page, 14, 30);
  // Far enough to end outside the settle's reach.
  await page.mouse.wheel(0, -vh * .4);
  expect(await rest(page)).toBeLessThan(past - vh * config.captureDistance);
  // Flings, also one that starts close by and is still speeding up.
  for (const [from, step, count] of [[1000, 110, 18], [600, 110, 14], [600, 60, 20]]) {
    await place(page, past - from);
    await roll(page, step, count);
    expect(await rest(page), `fling of ${step} px per frame from ${from}`).toBeGreaterThan(past + 400);
  }
});

test("New input cancels a settle at once, and small steps always lead out of a section", async ({ page }) => {
  await open(page);
  const { about, countdown } = await rests(page);
  for (const cancel of ["wheel", "key", "press"] as const) {
    await place(page, about + 320);
    await wheel(page, -180);
    await page.waitForFunction(y => scrollY < y + 110, about);
    const from = await at(page);
    expect(from).toBeGreaterThan(about + 5);
    if (cancel === "wheel") { await page.mouse.wheel(0, 200); expect(Math.abs(await rest(page) - from - 200), "wheel starts from where the page is").toBeLessThan(30); }
    if (cancel === "key") { await page.keyboard.press("ArrowDown"); expect(await rest(page), "the key moves away and is not pulled back").toBeGreaterThan(from + 20); }
    if (cancel === "press") { await page.mouse.down(); const held = await at(page); await page.waitForTimeout(900); expect(Math.abs(await at(page) - held)).toBeLessThanOrEqual(2); await page.mouse.up(); await page.waitForTimeout(400); expect(Math.abs(await at(page) - held)).toBeLessThanOrEqual(2); }
  }
  // One 60 px notch at a time, stopping after each.
  await place(page, countdown);
  let y = await at(page);
  for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 60); const next = await rest(page); expect(next - y, `step ${i}`).toBeGreaterThan(50); y = next; }
  // Turning back towards the section still rests it.
  await page.mouse.wheel(0, -100);
  expect(Math.abs(await rest(page) - countdown)).toBeLessThanOrEqual(1);
});

test("Mid-section stops stay put and pins keep their own scrolling", async ({ page }) => {
  await open(page);
  const points = await rests(page), vh = page.viewportSize()!.height;
  for (const y of [points.about + vh / 2, points.journey + 130, points.journeyEnd - 130, points.journeyEnd + vh / 2, points.countdown + vh * .6, points.past + vh / 2]) {
    await place(page, y - 120);
    await wheel(page, 120);
    expect(Math.abs(await rest(page) - y), `stop at ${y}`).toBeLessThanOrEqual(4);
  }
  // Each speaker still snaps to its own position.
  for (const index of [1, 3]) {
    const rest3 = points.speakers + index * vh / 2;
    await place(page, rest3 - vh / 2);
    await wheel(page, 100);
    expect(Math.abs(await rest(page) - rest3), `speaker ${index + 1}`).toBeLessThanOrEqual(2);
    await expect(page.locator("[data-speaker-item]").nth(index).getByRole("button")).toHaveAttribute("aria-current", "true");
  }
});

test("Links, jumps, the carousel, keys and the scrollbar lead to no settle of their own", async ({ browser, baseURL }, info) => {
  const chrome = await browser.browserType().launch({ args: ["--disable-3d-apis"], ignoreDefaultArgs: ["--hide-scrollbars"] });
  const page = await chrome.newPage({ viewport: info.project.use.viewport!, baseURL });
  try {
    await open(page);
    const points = await rests(page);
    await page.getByRole("link", { name: /explore speakers/i }).click();
    expect(Math.abs(await rest(page) - points.speakers)).toBeLessThanOrEqual(2);
    // Scrolling up brings the header back.
    await wheel(page, -400);
    await page.locator("[data-site-header]").getByRole("link", { name: "About", exact: true }).click();
    // Links leave room for the header, within the settle's reach, and stay there.
    const margin = await page.locator("#about").evaluate(node => parseFloat(getComputedStyle(node).scrollMarginTop));
    expect(Math.abs(await rest(page) - points.about + margin)).toBeLessThanOrEqual(1);

    // Sideways on the carousel, off the section's own rest position.
    await place(page, points.past - 100);
    const row = page.locator("[data-archive-scroller]");
    await row.hover();
    const before = await at(page);
    for (let i = 0; i < 8; i++) { await page.mouse.wheel(90, 4); await page.waitForTimeout(16); }
    expect(Math.abs(await rest(page) - before)).toBeLessThanOrEqual(40);
    expect(await row.evaluate(node => node.scrollLeft)).toBeGreaterThan(100);

    await place(page, points.about);
    const key = async (name: string) => { const from = await at(page); await page.keyboard.press(name); await page.waitForTimeout(350); return await at(page) - from; };
    expect(await key("Space")).toBeGreaterThan(300);
    await rest(page);
    await place(page, points.countdown);
    for (let i = 0; i < 5; i++) expect(await key("ArrowDown"), "arrow").toBeGreaterThan(20);
    expect(await key("PageDown")).toBeGreaterThan(300);

    // The scrollbar thumb, held still near a rest position and then let go.
    await place(page, 300);
    const { width, height } = page.viewportSize()!, total = await page.evaluate(() => document.documentElement.scrollHeight);
    const thumb = (y: number) => (y + height / 2) / total * height;
    await page.mouse.move(width - 7, thumb(300));
    await page.mouse.down();
    await page.mouse.move(width - 7, thumb(points.about - 70), { steps: 6 });
    const held = await at(page);
    expect(Math.abs(held - points.about)).toBeLessThan(height * config.captureDistance);
    expect(Math.abs(held - points.about)).toBeGreaterThan(10);
    await page.waitForTimeout(900);
    expect(await at(page)).toBe(held);
    await page.mouse.up();

    await place(page, points.footer);
    await page.locator("footer").getByRole("link", { name: /top/i }).click();
    await expect.poll(() => at(page), { timeout: 5000 }).toBe(0);
  } finally { expect(errors.get(page)).toEqual([]); await chrome.close(); }
});

test("Team keeps free scrolling and its link back lands on the section", async ({ page }) => {
  await page.goto("/team");
  await page.mouse.move(700, 450);
  await page.waitForTimeout(1500);
  await wheel(page, 700);
  const y = await rest(page);
  await wheel(page, 60);
  expect(await rest(page) - y).toBeGreaterThan(50);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator("[data-site-header]").getByRole("link", { name: "Speakers", exact: true }).click();
  await expect(page).toHaveURL(/\/#speakers$/);
  await page.waitForFunction(() => !document.documentElement.hasAttribute("data-route-changing") && document.getElementById("speakers"), null, { timeout: 15_000 });
  expect(Math.abs(await rest(page) - await topOf(page, "speakers"))).toBeLessThanOrEqual(2);
});

test("The dwell slows a slow pass a little and leaves a fast one alone", async ({ page }) => {
  await open(page);
  const { about } = await rests(page);
  // Both passes end out of the settle's reach, so the distance covered is exactly what the wheel was allowed.
  const pass = async (from: number, step: number, steps: number) => {
    await place(page, from);
    await roll(page, step, steps);
    return await rest(page) - from;
  };
  const slow = await pass(about - 80, 5, 80), fast = await pass(about - 180, 45, 12);
  console.log("slow", slow, "of 400, fast", fast, "of 540");
  const reach = 2 * config.dwellRange * page.viewportSize()!.height;
  expect(slow).toBeLessThan(396);
  expect(slow).toBeGreaterThan(400 - reach / (1 - config.dwellMaxReduction) * config.dwellMaxReduction);
  expect(Math.abs(fast - 540)).toBeLessThanOrEqual(2);
});

test("Reduced motion turns it off", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  const { about } = await rests(page);
  await place(page, about - 260);
  await wheel(page, 160);
  expect(Math.abs(await rest(page) - about + 100)).toBeLessThanOrEqual(4);
});

test("Touch devices scroll freely by default", async ({ page }, info) => {
  test.skip(info.project.name !== "390", "Touch only");
  await open(page);
  const about = await topOf(page, "about");
  await place(page, about - 260);
  await wheel(page, 160);
  expect(Math.abs(await rest(page) - about + 100)).toBeLessThanOrEqual(4);
});

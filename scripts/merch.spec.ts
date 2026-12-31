import { expect, test, type Page } from "@playwright/test";
import { join } from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { siteCopy } from "../src/content/content";
import { defaultCatalogue, parseCatalogue, parseOffer } from "../src/lib/merch";
import { formatPrice, upiLink, qrPath } from "../src/lib/ticketTypes";
import { enterExperience } from "./intro";
import fixture from "./fixture-merch.json" with { type: "json" };

const output = process.env.TEDX_MERCH_DIR ?? "test-results/merch";
const shown = parseCatalogue(fixture)!;
const onSale = shown.filter(product => product.status === "open");
const tee = shown[0];
const transition = (page: Page) => page.locator("canvas[data-route-dust]");
const waitIdle = (page: Page) => expect(page.locator("html")).not.toHaveAttribute("data-route-changing", "", { timeout: 15000 });
const desktop = (name: string) => name !== "390";

async function expectNoFigure(page: Page) {
  await expect(page.locator("canvas[data-hero-canvas]")).toBeHidden();
  await expect(page.locator("#hero, #tickets, [data-hero-fallback], canvas[data-footer-field]")).toHaveCount(0);
  await expect(transition(page)).toHaveAttribute("data-route-dust", "ambient");
}

test("Merch loads directly and refreshes with the live catalog and product detail", async ({ page }, info) => {
  test.skip(info.project.name === "1920", "The catalog is reviewed at desktop and mobile widths.");
  const shot = (name: string) => page.screenshot({ path: join(output, info.project.name, name + ".jpg") });
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  const response = await page.goto("/merch");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: siteCopy.merchTitle, level: 1 })).toBeVisible();
  await expectNoFigure(page);
  await page.reload();
  await expectNoFigure(page);
  await expect(page.locator(".calibration")).toHaveCount(0);
  await expect(page.locator("#footer")).toContainText(siteCopy.licence);
  const products = page.locator("#merch [data-product] > button");
  await expect(products).toHaveCount(shown.length);
  await expect(products.first()).toContainText(tee.name);
  await expect(products.first()).toContainText(formatPrice(tee.price));
  await page.locator("#merch [data-dust-image] img").first().evaluate((image: HTMLImageElement) => image.decode());
  await page.waitForTimeout(750);
  await shot("catalog");

  if (!desktop(info.project.name)) await page.getByRole("button", { name: siteCopy.navigation.menu }).click();
  await expect(page.locator("[data-site-header]").getByRole("link", { name: siteCopy.navigation.merch, exact: true })).toHaveAttribute("aria-current", "location");
  await shot("merch-active");
  if (!desktop(info.project.name)) await page.getByRole("button", { name: siteCopy.close }).click();

  if (desktop(info.project.name)) {
    const images = products.first().locator("[data-dust-image]"), alternate = products.first().locator("[data-alternate]");
    await products.first().hover();
    await expect(alternate).toHaveAttribute("data-alternate", "true");
    await expect(images.first()).toHaveCSS("opacity", "0");
    await expect(images.last()).toHaveAttribute("data-image-visible", "true");
    await page.mouse.move(1, 1);
    await expect(alternate).toHaveAttribute("data-alternate", "false");
    await expect(images.first()).toHaveCSS("opacity", "1");
    await expect(images.last()).toHaveAttribute("data-image-visible", "false");
    // Going straight from one product to the other dissolves both photos; neither may cancel the other.
    await page.evaluate(() => {
      const steps: number[][] = [];
      Object.assign(window, { steps });
      document.querySelectorAll("#merch [data-alternate] [data-dust-image]").forEach((image, index) => {
        steps[index] = [];
        new MutationObserver(() => steps[index].push(Number((image as HTMLElement).dataset.resolve)))
          .observe(image, { attributes: true, attributeFilter: ["data-resolve"] });
      });
    });
    await products.first().hover();
    await page.waitForTimeout(700);
    for (const index of [1, 0]) {
      await page.evaluate(() => (window as unknown as { steps: number[][] }).steps.forEach(values => { values.length = 0; }));
      await products.nth(index).hover();
      await page.waitForTimeout(700);
      const partial = await page.evaluate(() => (window as unknown as { steps: number[][] }).steps
        .map(values => values.filter(value => value > 0 && value < 1).length));
      expect(Math.min(...partial)).toBeGreaterThan(3);
    }
    await page.mouse.move(1, 1);
    await page.waitForTimeout(700);
  }
  // Buy opens this site's own order page, and a product that cannot be bought says why on its button.
  const buy = page.locator("#merch").getByRole("link", { name: siteCopy.merchBuy, exact: true });
  await expect(buy).toHaveCount(onSale.length);
  await expect(page.locator('[data-product="fixture-cap"]').getByRole("button", { name: siteCopy.soldOut })).toBeDisabled();
  for (const [i, item] of onSale.entries()) {
    await expect(buy.nth(i)).toHaveAttribute("href", `/merch/${item.slug}`);
    const card = (await products.nth(i).boundingBox())!, button = (await buy.nth(i).boundingBox())!;
    expect(Math.abs(button.width - card.width)).toBeLessThan(1);
    // On desktop the products and their buttons share the first screen.
    if (desktop(info.project.name)) expect(button.y + button.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  }
  await products.first().click();
  const panel = page.getByRole("dialog");
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("heading", { name: tee.name })).toBeVisible();
  await expect(panel.getByRole("link", { name: siteCopy.merchBuy })).toHaveAttribute("href", `/merch/${tee.slug}`);
  await expect(panel).toContainText(tee.sizes.map(size => size.name).join(" · "));
  await expect(panel.locator("[data-dust-image]")).toHaveCount(tee.photos.length);
  await expect(panel.locator("[data-detail-ready]")).toHaveCount(1);
  await page.waitForTimeout(480);
  await shot("product-detail");
  const last = panel.locator("[data-dust-image]").last();
  await last.scrollIntoViewIfNeeded();
  await expect(last).toHaveAttribute("data-image-visible", "true");
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(products.first()).toBeFocused();
  expect(errors).toEqual([]);
});

test("Only checked public merch fields leave the backend's answer", async ({}, info) => {
  test.skip(info.project.name !== "1440", "Logic only.");
  expect(parseCatalogue(null)).toBeNull();
  expect(parseCatalogue({ error: "no" })).toBeNull();
  const [item] = fixture.products, id = "0b7e8f0e-0000-4000-8000-000000000001";
  const odd = parseCatalogue({ products: [
    { ...item, secret: "x", images: [{ id, width: 10, height: 20 }, { id: "../../admin", width: 1, height: 1 }] },
    { ...item, price: 0 }, { ...item, price: "5" }, { ...item, status: "hidden" }, { ...item, slug: "a/b" }, null,
  ] })!;
  expect(odd).toHaveLength(1);
  expect(JSON.stringify(odd)).not.toContain("secret");
  expect(odd[0].photos).toEqual([{ src: `/api/merch/photos/${id}`, width: 10, height: 20 }]);
  // Until staff upload one, a known product keeps the photos that came with the site and a new one has none.
  expect(parseCatalogue(fixture)!.map(product => product.photos.length)).toEqual([2, 2, 1]);
  expect(parseCatalogue({ products: [{ ...item, slug: "constructor" }] })![0].photos).toEqual([]);
  expect(parseOffer({ product: null })).toBeNull();
});

test("A change in the dashboard reaches an open merch page", async ({ page }, info) => {
  test.skip(info.project.name !== "1440", "The same code runs at every width.");
  await page.route("**/api/merch", route => route.fulfill({ json: { products: [{ ...tee, price: 450, name: "Renamed Tee" }] } }));
  await page.goto("/merch");
  const cards = page.locator("[data-product]");
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText("Renamed Tee");
  await expect(cards).toContainText("₹450");
});

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");

test("While orders are closed the products show and nothing can be paid", async ({ page }, info) => {
  test.skip(info.project.name === "1920", "Desktop 1440 and mobile 390 cover the cards.");
  // What the site falls back to is the same as the dashboard's switch being off.
  expect(defaultCatalogue.map(({ slug, price, status }) => [slug, price, status])).toEqual([["genesis-tee", 369, "closed"], ["genesis-hoodie", 749, "closed"]]);
  await page.route("**/api/merch", route => route.fulfill({ json: { products: defaultCatalogue } }));
  await page.goto("/merch");
  const cards = page.locator("[data-product]");
  await expect(cards).toHaveCount(2);
  await expect(page.locator("#merch").getByRole("button", { name: siteCopy.merchClosed, exact: true })).toHaveCount(2);
  await expect(page.locator("#merch").getByRole("link", { name: siteCopy.merchBuy })).toHaveCount(0);
  await cards.first().getByRole("button").first().click();
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText("₹369");
  await expect(panel.getByRole("button", { name: siteCopy.merchClosed })).toBeDisabled();
  await expect(panel.getByRole("link")).toHaveCount(0);
});

test("A closed switch on the order page takes the form and payment details away", async ({ page }, info) => {
  test.skip(info.project.name !== "1440", "The same code runs at every width.");
  await page.route("**/api/merch/order?*", route => route.fulfill({ json: { ok: true, offer: {
    product: { ...tee, status: "closed" }, eventName: "TEDxCUSAT", contactEmail: "a@example.com", pickup: "", csrfToken: "t", upiId: "", paymentQuote: "" } } }));
  await page.goto(`/merch/${tee.slug}`);
  await expect(page.getByText("This product cannot be ordered right now.")).toBeVisible();
  await expect(page.locator("form, svg[aria-label='UPI payment QR code']")).toHaveCount(0);
});

test("Buy leads through the order form to an order number", async ({ page }, info) => {
  test.skip(info.project.name === "1920", "Desktop 1440 and mobile 390 cover the form.");
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/merch");
  await page.locator(`[data-product="${tee.slug}"]`).getByRole("link", { name: siteCopy.merchBuy }).click();
  await expect(page).toHaveURL(new RegExp(`/merch/${tee.slug}$`));
  await waitIdle(page);
  await expect(page.getByRole("heading", { level: 1, name: tee.name })).toBeVisible();
  await expect(page.getByText(fixture.upiId)).toBeVisible();
  await expect(page.locator("#merch")).toContainText("Test pickup desk");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);

  // Nothing is sent until every field is right.
  let posts = 0;
  page.on("request", request => { if (request.method() === "POST" && request.url().includes("/api/merch/order")) posts++; });
  const submit = page.locator("button[type=submit]");
  await submit.click();
  await expect(page.getByText("Choose a size.")).toBeVisible();
  expect(posts).toBe(0);

  await expect(page.getByRole("radio", { name: "XS" })).toBeDisabled();
  await page.getByRole("radio", { name: "M", exact: true }).check();
  await expect(page.getByText("Choose a size.")).toBeHidden();
  const more = page.getByRole("button", { name: "One more" });
  for (let i = 1; i < tee.maxQuantity; i++) await more.click();
  await expect(more).toBeDisabled();
  const quantity = page.getByLabel("Quantity");
  await quantity.fill("99");
  await expect(quantity).toHaveValue(String(tee.maxQuantity));
  await quantity.fill("2");

  // The amount to pay, its QR code and the button follow the quantity.
  const amount = tee.price * 2;
  await expect(page.getByText(`Pay ${formatPrice(amount)}`)).toBeVisible();
  await expect(submit).toContainText(formatPrice(amount));
  await expect(page.getByRole("img", { name: "UPI payment QR code" }).locator("path"))
    .toHaveAttribute("d", qrPath(upiLink(fixture.upiId, "TEDxCUSAT", amount)).path);

  await page.getByLabel(/Full name/).fill("Test Buyer");
  await page.getByLabel(/Email address/).fill("buyer@example.com");
  await page.getByLabel(/Phone number/).fill("9876543210");
  await page.getByLabel(/UTR/).fill(fixture.usedUtr);
  await page.locator('input[name="payment_screenshot"]').setInputFiles({ name: "receipt.png", mimeType: "image/png", buffer: png });
  await submit.click();
  await expect(page.getByText("This payment reference has already been registered.")).toBeVisible();
  await expect(page.getByLabel(/UTR/)).toBeFocused();
  // Everything typed is still there.
  await expect(page.getByRole("radio", { name: "M", exact: true })).toBeChecked();
  await expect(quantity).toHaveValue("2");
  await page.getByLabel(/UTR/).fill("012345678901");
  await submit.click();
  await expect(page.locator("[data-order-number]")).toHaveText("TEST42");
  await expect(page.getByRole("heading", { name: "Order received" })).toBeFocused();
  await expect(page.locator("#merch")).toContainText(formatPrice(amount));
  expect(posts).toBe(2);
  expect(errors).toEqual([]);
});

test("The order endpoint passes on only known fields and renews an old session", async ({ request }, info) => {
  test.skip(info.project.name !== "1440", "Server only.");
  const url = `/api/merch/order?product=${tee.slug}`;
  const fields = { size: "M", quantity: "1", full_name: "A", email: "a@example.com", phone: "9876543210", utr: "012345678901", csrfmiddlewaretoken: fixture.csrf, payment_quote: "quote" };
  const proof = { name: "r.png", mimeType: "image/png", buffer: png };
  // Without the cookie the form gets fresh details, and nothing is ordered.
  const early = await request.post(url, { multipart: { ...fields, payment_screenshot: proof } });
  expect(early.status()).toBe(409);
  expect((await early.json()).offer.upiId).toBe(fixture.upiId);
  // That answer brought the cookie. The fixture refuses any field it does not know.
  const placed = await request.post(url, { multipart: { ...fields, amount: "1", unit_price: "1", payment_screenshot: proof } });
  expect(await placed.json()).toEqual({ ok: true, number: "TEST42", amount: tee.price });
  expect((await request.get("/api/merch/order?product=../../admin")).status()).toBe(404);
  expect((await request.get("/api/merch/order?product=nothing")).status()).toBe(404);
  const photo = await request.get(`/api/merch/photos/${fixture.products[2].images[0].id}`);
  expect(photo.headers()).toMatchObject({ "content-type": "image/webp", "cache-control": expect.stringContaining("immutable") });
  expect((await request.get("/api/merch/photos/..%2F..%2Fadmin")).status()).toBe(404);
});

test("A product that is not on sale sends the visitor back to the merch", async ({ page }, info) => {
  test.skip(info.project.name !== "1440", "Server redirect.");
  for (const slug of ["fixture-cap", "nothing"]) {
    await page.goto(`/merch/${slug}`);
    await expect(page).toHaveURL(/\/merch$/);
  }
});

test("Five round trips dispose route resources and preserve history and scrolling", async ({ page }, info) => {
  test.skip(info.project.name !== "1440", "Resource counts are measured in one production Chromium viewport.");
  test.setTimeout(120000);
  await page.addInitScript(() => {
    const proto = WebGL2RenderingContext.prototype;
    const counts: Record<string, number> = {};
    const stageCounts: Record<string, number> = {};
    Object.assign(window, { routeGLResources: counts, stageGLResources: stageCounts });
    const isStage = (gl: WebGL2RenderingContext) =>
      gl.canvas instanceof HTMLCanvasElement && gl.canvas.hasAttribute("data-hero-canvas");
    for (const name of ["Texture", "Buffer", "Framebuffer", "Program", "VertexArray", "Renderbuffer"]) {
      const live = new WeakSet<object>();
      const source = proto as unknown as Record<string, (...args: unknown[]) => unknown>;
      const create = source["create" + name], dispose = source["delete" + name];
      counts[name] = 0;
      stageCounts[name] = 0;
      source["create" + name] = function (this: WebGL2RenderingContext, ...args: unknown[]) {
        const item = create.apply(this, args) as object | null;
        if (item) {
          live.add(item);
          counts[name]++;
          if (isStage(this)) stageCounts[name]++;
        }
        return item;
      };
      source["delete" + name] = function (this: WebGL2RenderingContext, item: unknown) {
        if (item && live.delete(item as object)) {
          counts[name]--;
          if (isStage(this)) stageCounts[name]--;
        }
        return dispose.call(this, item);
      };
    }
  });
  await page.goto("/?perf");
  await enterExperience(page);
  await expect(page.locator("canvas[data-hero-painted]")).toHaveCount(1);
  const stage = await transition(page).elementHandle();
  const timeOrigin = await page.evaluate(() => performance.timeOrigin);
  const mark = async () => page.evaluate(() => {
    let triggers: unknown[] = [];
    dispatchEvent(new CustomEvent("perf:scroll-triggers", { detail: (value: unknown[]) => { triggers = value; } }));
    const resources = window as unknown as {
      routeGLResources: Record<string, number>;
      stageGLResources: Record<string, number>;
    };
    return {
      triggers: triggers.length,
      canvases: document.querySelectorAll("canvas").length,
      webgl: resources.routeGLResources,
      stageWebgl: resources.stageGLResources,
    };
  });
  const initialHome = await mark();
  expect(initialHome.triggers).toBeGreaterThan(0);
  expect(initialHome.webgl.Texture).toBeGreaterThan(0);
  const samples: { home: Awaited<ReturnType<typeof mark>>; merch: Awaited<ReturnType<typeof mark>> }[] = [];

  for (let i = 0; i < 5; i++) {
    if (i === 0) await page.locator("[data-site-header]").getByRole("link", { name: siteCopy.navigation.merch, exact: true }).click();
    else if (i === 4) await page.evaluate(() => history.back());
    else await page.locator("[data-site-header]").getByRole("link", { name: siteCopy.navigation.merch, exact: true }).click();
    await expect(page.getByRole("heading", { name: siteCopy.merchTitle, level: 1 })).toBeVisible();
    await waitIdle(page);
    await expectNoFigure(page);
    await expect(page.locator("main [data-dust-image] canvas")).toHaveCount(0);
    const merch = await mark();
    // The header, the MERCH title and the footer's two.
    expect(merch.triggers).toBe(4);
    if (samples.length) expect(merch.canvases).toBe(samples[0].merch.canvases);
    // The stage keeps the hero's programs and textures for the next visit. They must never add up.
    if (samples.length) expect(merch.webgl).toEqual(samples[0].merch.webgl);
    for (const [name, count] of Object.entries(merch.webgl)) expect(count).toBeLessThanOrEqual(initialHome.webgl[name]);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    if (i === 4) await page.screenshot({ path: join(output, info.project.name, "arrive-from-back.jpg") });
    if (i === 0) {
      await page.mouse.wheel(0, 640);
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(300);
      await page.mouse.wheel(0, -1000);
      await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    }

    if (i === 3) await page.getByRole("link", { name: "TEDxCUSAT", exact: true }).click();
    else if (i === 4) await page.evaluate(() => history.forward());
    else await page.evaluate(() => history.back());
    await expect(page.locator("#hero")).toBeVisible({ timeout: 15000 });
    await waitIdle(page);
    await expect(page.locator(".calibration, #store")).toHaveCount(0);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await expect(page.locator("canvas[data-hero-painted]")).toHaveCount(1, { timeout: 15000 });
    const returned = await mark();
    expect(returned.triggers).toBe(initialHome.triggers);
    expect(returned.canvases).toBe(initialHome.canvases);
    // Journey preloads its own renderer when it nears the viewport. Check the
    // persistent stage across Home visits and all contexts on Merch above.
    if (samples.length) expect(returned.stageWebgl).toEqual(samples[0].home.stageWebgl);
    expect(returned.stageWebgl.Texture).toBeLessThanOrEqual(initialHome.stageWebgl.Texture);
    samples.push({ home: returned, merch });
  }
  expect(await page.locator("main [data-hud-index][id]").evaluateAll(nodes => nodes.map(node => node.id)))
    .toEqual(["hero", "about", "journey", "speakers", "past-speakers", "footer"]);
  await expect(page.locator("#past-speakers")).toHaveAttribute("data-hud-index", "05");
  await expect(page.locator("#footer")).toHaveAttribute("data-hud-index", "06");
  expect(await stage?.evaluate(node => node.isConnected)).toBe(true);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(timeOrigin);
  const directory = join(output, info.project.name);
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, "resources.json"), JSON.stringify({ initialHome, samples }, null, 2));

  await page.addStyleTag({ content: "[data-perf-overlay] { display: none !important; }" });
  await page.mouse.move(0, 0);
  await page.locator("#about").evaluate(node => {
    const top = node.getBoundingClientRect().top + scrollY;
    scrollTo(0, top + 90);
  });
  await page.waitForTimeout(150);
  await page.evaluate(() => scrollBy(0, -28));
  await expect(page.locator("[data-site-header]")).not.toHaveAttribute("data-retracted", "");
  await page.waitForTimeout(320);
  await expect(page.locator("[data-site-header]").getByRole("link", { name: siteCopy.navigation.about })).toHaveAttribute("aria-current", "location");
  await page.screenshot({ path: join(directory, "home-active.jpg") });
});

test("Reduced motion keeps cross-route links and scroll anchors working", async ({ page }, info) => {
  test.skip(info.project.name !== "1440", "Desktop covers the primary Tickets link.");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/merch");
  await expect(transition(page)).toHaveAttribute("data-route-dust", "idle");
  const origin = await page.evaluate(() => performance.timeOrigin);
  await page.locator("[data-site-header]").getByRole("link", { name: siteCopy.navigation.tickets, exact: true }).click();
  await waitIdle(page);
  await expect(page).toHaveURL(/\/tickets$/);
  await expect(page.locator("#tickets-page")).toBeFocused();
  await expect(page.locator(".calibration")).toHaveCount(0);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin);
  await page.evaluate(() => history.back());
  await expect(page.getByRole("heading", { name: siteCopy.merchTitle, level: 1 })).toBeVisible();
  await waitIdle(page);
  await expect(transition(page)).toHaveAttribute("data-route-dust", "idle");
});

test("Route dust frames register before and after the route commits @shots", async ({ page }, info) => {
  test.skip(info.project.name === "1920", "One desktop and one mobile viewport cover the route animation.");
  test.setTimeout(90000);
  await page.goto("/");
  await enterExperience(page);
  await expect(page.locator("canvas[data-hero-painted]")).toHaveCount(1);
  await page.waitForTimeout(450);
  await page.clock.install();
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 120)));
  const chip = page.locator("[data-site-header]").getByRole("link", { name: siteCopy.navigation.merch, exact: true });
  await chip.evaluate(node => {
    const box = node.getBoundingClientRect();
    node.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, button: 0,
      clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 }));
  });
  await expect(transition(page)).toHaveAttribute("data-route-dust", "cover");
  const directory = join(output, info.project.name);
  const times: { frame: string; elapsed: number }[] = [];
  const shot = (key: string) => page.screenshot({ path: join(directory, key + ".jpg") });
  async function capture(phase: string, time: number) {
    const label = phase + "-" + time;
    const elapsed = Number(await transition(page).getAttribute("data-dust-elapsed"));
    times.push({ frame: label, elapsed: phase === "cover" && time === 600 && elapsed === 0 ? 600 : elapsed });
    await shot(label);
  }
  for (const time of [0, 150, 300, 450, 600]) {
    if (time) await page.clock.runFor(time === 150 ? 178 : 150);
    await capture("cover", time);
  }
  await expect(transition(page)).toHaveAttribute("data-route-dust", "reveal", { timeout: 12000 });
  for (const time of [0, 150, 300, 450, 600]) {
    if (time) await page.clock.runFor(time === 150 ? 166 : 150);
    await capture("reveal", time);
  }
  await writeFile(join(directory, "frames.json"), JSON.stringify(times, null, 2));
  await page.clock.runFor(180);
  await waitIdle(page);
  await expectNoFigure(page);
  await shot("from-home");
});

import { expect, test, type Page } from "@playwright/test";
import { enterExperience } from "./intro";

/** Every visible element's box, transform and text. Photos may change colour. Canvases are covered by the shader tests. */
const layout = (page: Page, root: string) => page.locator(root).evaluate(node => [...node.querySelectorAll("*")].map(part => {
  const { x, y, width, height } = part.getBoundingClientRect(), { transform } = getComputedStyle(part);
  return [part.tagName, x, y, width, height, transform, part.childElementCount ? "" : part.textContent].join(" | ");
}));

async function sweep(page: Page, root: string) {
  await page.mouse.move(1, 1);
  await page.waitForTimeout(300);
  const rest = await layout(page, root);
  for (const control of await page.locator(`${root} :is(a, button):visible`).all()) {
    const box = await control.boundingBox();
    if (!box || box.y < 82 || box.y + box.height > 900 || await control.isDisabled()) continue;
    await page.mouse.move(box.x + box.width * .3, box.y + box.height / 2);
    if (await control.getAttribute("aria-disabled") !== "true") await expect(control).toHaveCSS("cursor", "pointer");
  }
  for (const [x, y] of [[200, 300], [1000, 300], [1000, 700], [400, 700]]) {
    await page.mouse.move(x, y, { steps: 4 });
    expect(await page.evaluate(([left, top]) => getComputedStyle(document.elementFromPoint(left, top)!).cursor, [x, y])).not.toBe("none");
  }
  // Longer than the 420 ms photo swap on Merch.
  await page.waitForTimeout(800);
  expect(await layout(page, root)).toEqual(rest);
}

test.beforeEach(({}, info) => { test.skip(info.project.name !== "1440", "Hover needs one desktop viewport."); });

test("Nothing on home follows, moves or scales with the mouse", async ({ page }) => {
  await page.goto("/?quality=low");
  await enterExperience(page);
  for (const id of ["journey", "speakers", "past-speakers", "footer"]) {
    await page.evaluate(target => {
      const node = document.getElementById(target)!, pinned = node.closest(".pin-spacer") ?? node;
      scrollTo({ top: pinned.getBoundingClientRect().top + scrollY + (target === "speakers" ? innerHeight * .3 : 2), behavior: "instant" });
    }, id);
    await page.waitForTimeout(1800);
    await sweep(page, `#${id}`);
  }
});

for (const [path, root] of [["/team", "#team"], ["/merch", "#merch"]])
  test(`Nothing on ${path} follows, moves or scales with the mouse`, async ({ page }) => {
    await page.goto(path);
    await page.waitForTimeout(2200);
    await sweep(page, root);
    await expect(page.locator("body")).not.toContainText(/resolve/i);
  });

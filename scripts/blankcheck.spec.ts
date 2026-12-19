import { expect, test, type Page } from "@playwright/test";
import { enterExperience } from "./intro";

// The checker only exists in development builds: run these against `next dev`.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "1440" || process.env.TEDX_PLAYWRIGHT_SERVER === "production", "Desktop, development build only.");
});

/** Steps through the page and returns every position where less than 40% of the viewport shows content. */
async function thin(page: Page, step: number) {
  return page.evaluate(async step => {
    const limit = document.documentElement.scrollHeight - innerHeight, low: string[] = [];
    for (let y = 0; y <= limit; y += step) {
      scrollTo(0, y);
      // Software GL can paint late, so a thin reading gets up to a second to settle.
      const until = performance.now() + 1000;
      let content = 0, sections: string[] = [];
      do {
        await new Promise(resolve => setTimeout(resolve, 90));
        ({ content, sections } = window.blankCheck!());
      } while (content < .4 && performance.now() < until);
      if (content < .4) low.push(`${y}: ${Math.round(content * 100)}% in ${sections.join(" + ")}`);
    }
    return low;
  }, step);
}

test("Home never shows a mostly empty viewport", async ({ page }) => {
  await page.goto("/?blankcheck=1&quality=high");
  await enterExperience(page);
  await page.waitForTimeout(1500);
  expect(await thin(page, 60)).toEqual([]);
});

test("Team never shows a mostly empty viewport", async ({ page }) => {
  await page.goto("/team?blankcheck=1");
  await expect(page.locator("html:not([data-loading])")).toHaveCount(1);
  await page.waitForTimeout(1500);
  expect(await thin(page, 60)).toEqual([]);
});

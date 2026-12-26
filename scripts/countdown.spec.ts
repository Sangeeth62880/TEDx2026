import { expect, test } from "@playwright/test";
import { readClock, spokenTime, type Reading } from "../src/components/countdown/clock";
import { countdownSection as config } from "../src/data/countdown";
import { digitLayout } from "../src/lib/grid/digits";
import fixture from "./fixture-site.json" with { type: "json" };

const start = Date.parse(fixture.event.start), end = Date.parse(fixture.event.end), span = { start, end };
const blank = (): Reading => ({ phase: "before", days: 0, hours: 0, minutes: 0, seconds: 0 });

test("the clock and the digit grid follow the absolute dates", ({}, info) => {
  test.skip(info.project.name !== "1440", "Pure functions.");
  const left = ((21 * 24 + 4) * 60 + 12) * 60_000;
  expect(readClock(start - left, span, blank())).toEqual({ phase: "before", days: 21, hours: 4, minutes: 12, seconds: 0 });
  expect(spokenTime(readClock(start - left, span, blank()))).toBe("21 days, 4 hours, 12 minutes");
  expect(readClock(start - 1, span, blank()).seconds).toBe(1);
  expect(readClock(start, span, blank()).phase).toBe("live");
  expect(readClock(end, span, blank()).phase).toBe("after");
  expect(digitLayout(2, false)).toMatchObject({ cols: 61, rows: 15 });
  expect(digitLayout(3, false).cols).toBe(67);
  expect(digitLayout(2, true)).toMatchObject({ cols: 29, rows: 22 });
});

const { copy } = config;
for (const [phase, now, heading, buttons] of [
  ["before", start - 90_000_000, copy.eyebrow, 1], ["live", start + 60_000, copy.live, 1], ["after", end + 60_000, copy.after, 0],
] as const) test(`the section shows its ${phase} state`, async ({ page }) => {
  await page.addInitScript(offset => { const real = Date.now; Date.now = () => real() + offset; }, now - Date.now());
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const section = page.locator("#countdown");
  await expect(section).toHaveAttribute("data-phase", phase);
  await expect(section.locator("h2")).toHaveText(`${config.index} - ${heading}`);
  await expect(section.locator('a[href="/tickets"]')).toHaveCount(buttons);
  await expect(section.getByRole("timer", { includeHidden: true })).toHaveText(phase === "before" ? /^1 day, \d+ hours?, \d+ minutes?$/ : heading);
  expect(errors).toEqual([]);
});

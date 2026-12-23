import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { parseCouponEntries } from "../src/lib/couponLeaderboard";

const output = process.env.TEDX_COUPONS_DIR ?? "test-results/coupons";
const entries = [
  { rank: 1, name: "Test Seller One", books: 4, sold: 187 },
  { rank: 2, name: "Test Seller With A Much Longer Full Name", books: 3, sold: 120 },
  { rank: 2, name: "Test Seller Three", books: 3, sold: 120 },
  { rank: 4, name: "Test Seller Four", books: 1, sold: 32 },
];

test("The coupon parser keeps only the public fields", async ({}, info) => {
  test.skip(info.project.name !== "1440", "Unit check runs once.");
  expect(parseCouponEntries({ entries: [{ ...entries[0], phone: "x" }] })).toEqual([entries[0]]);
  expect(parseCouponEntries({ entries: [{ name: "No numbers" }] })).toBeNull();
  expect(parseCouponEntries(null)).toBeNull();
});

test("/coupons shows only the coupon leaderboard", async ({ page }, info) => {
  test.skip(info.project.name === "1920", "Desktop 1440 and mobile 390 cover the layout.");
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  let answer: object = { ok: true, entries };
  await page.route("**/api/coupons", route => route.fulfill({ json: answer }));

  await page.goto("/coupons");
  await expect(page.getByRole("heading", { name: "COUPONS", level: 1 })).toBeVisible();
  await expect(page.getByRole("row")).toHaveCount(5);
  await expect(page.getByRole("row").nth(1)).toHaveText(/01.*Test Seller One.*4.*187/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.waitForTimeout(700);
  const dir = join(output, info.project.name);
  await mkdir(dir, { recursive: true });
  await page.screenshot({ path: join(dir, "coupons.jpg") });

  answer = { ok: true, entries: [] };
  await page.reload();
  await expect(page.getByText("No coupons sold yet.")).toBeVisible();

  answer = { ok: false };
  await page.reload();
  await expect(page.getByText("unavailable")).toBeVisible();
  answer = { ok: true, entries };
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("row")).toHaveCount(5);
  expect(errors).toEqual([]);
});

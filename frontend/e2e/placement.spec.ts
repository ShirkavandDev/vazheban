import { expect, test } from "@playwright/test";

import { toFaDigits } from "../lib/fa";

// S5: a guest takes the whole exam, then signs up and the result is claimed (F2).
// Answering "no" to everything and "don't know" to every MC item keeps it deterministic:
// no false alarms → reliable, 12 MC items, an estimate near 0.
test("guest placement exam, then sign up claims the result", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const keyboard = testInfo.project.name === "desktop";

  await page.goto("/placement");
  await expect(page.getByRole("heading", { name: "آزمون تعیین سطح" })).toBeVisible();
  await page.getByRole("button", { name: "شروع آزمون" }).click();

  // Stage 1: 80 words. Desktop uses ← (نمی‌شناسم in RTL), phones tap the button.
  const progress = page.getByRole("progressbar");
  await expect(progress).toHaveAttribute("aria-valuemax", "80");
  const no = page.getByRole("button", { name: "نمی‌شناسم" });
  for (let i = 0; i < 80; i++) {
    if (keyboard) await page.keyboard.press("ArrowLeft");
    else await no.click();
    // Check the first answer, then go back one and redo it (undo works).
    if (i === 0) {
      await expect(progress).toHaveAttribute("aria-valuenow", "1");
      await page.getByRole("button", { name: "برگشت به واژه‌ی قبلی" }).click();
      await expect(progress).toHaveAttribute("aria-valuenow", "0");
      if (keyboard) await page.keyboard.press("ArrowLeft");
      else await no.click();
    }
  }

  // Stage 2: 12 adaptive questions, 4 options + «نمی‌دانم».
  await expect(page.getByRole("heading", { name: /مرحله‌ی دوم/ })).toBeVisible();
  for (let n = 1; n <= 12; n++) {
    await expect(page.getByText(`پرسش ${toFaDigits(n)} از ${toFaDigits(12)}`)).toBeVisible();
    await expect(page.getByRole("listitem").getByRole("button")).toHaveCount(5);
    if (keyboard) await page.keyboard.press("5");
    else await page.getByRole("button", { name: "نمی‌دانم" }).click();
  }

  // Result: estimate, range, level, 7 bands, sign-up CTA for guests.
  await expect(page.getByRole("heading", { name: "نتیجه‌ی آزمون تعیین سطح" })).toBeVisible();
  await expect(page.getByText(/بازه‌ی محتمل/)).toBeVisible();
  await expect(page.getByText("سطح مبتدی")).toBeVisible();
  await expect(page.getByRole("figure").getByRole("listitem")).toHaveCount(7);
  await expect(page.getByText(/واژه‌های ساختگی «می‌شناسم» گفتید/)).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("vb_guest_placement"))).toContain("guestToken");

  await page.getByRole("link", { name: "ساخت حساب و ذخیره‌ی نتیجه" }).click();
  await expect(page).toHaveURL("/signup");
  const form = page.locator("form").filter({ visible: true });
  await expect(form.getByText("پس از ساخت حساب در حسابتان ذخیره می‌شود")).toBeVisible();

  const username = `pl_${testInfo.project.name.replace(/\W/g, "")}_${Date.now().toString(36)}`;
  await form.getByLabel("نام کاربری").fill(username);
  await form.getByLabel("رمز عبور", { exact: true }).fill("correct-horse-1");
  await form.getByRole("button", { name: "ساخت حساب" }).click();

  await expect(page).toHaveURL("/dashboard");
  await expect(page.getByRole("status")).toContainText("نتیجه‌ی آزمون تعیین سطح در حساب شما ذخیره شد");
  expect(await page.evaluate(() => localStorage.getItem("vb_guest_placement"))).toBeNull();
});

test("a signed-in user's result offers studying, not sign-up", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const username = `pu_${testInfo.project.name.replace(/\W/g, "")}_${Date.now().toString(36)}`;
  await page.request.post("/api/auth/register", { data: { username, password: "correct-horse-1" } });

  await page.goto("/dashboard");
  await page.getByRole("link", { name: "آزمون تعیین سطح" }).click();
  await expect(page).toHaveURL("/placement");
  await page.getByRole("button", { name: "شروع آزمون" }).click();

  // Say yes to everything: pseudowords included, so the result is flagged unreliable.
  const yes = page.getByRole("button", { name: "می‌شناسم", exact: true });
  for (let i = 0; i < 80; i++) await yes.click();
  await expect(page.getByText(/چند پرسش بیشتر می‌پرسیم/)).toBeVisible();
  for (let n = 1; n <= 15; n++) {
    await expect(page.getByText(`پرسش ${toFaDigits(n)} از ${toFaDigits(15)}`)).toBeVisible();
    await page.getByRole("button", { name: "نمی‌دانم" }).click();
  }

  await expect(page.getByRole("heading", { name: "نتیجه‌ی آزمون تعیین سطح" })).toBeVisible();
  await expect(page.getByText(/واژه‌های ساختگی «می‌شناسم» گفتید/)).toBeVisible();
  await expect(page.getByRole("link", { name: "شروع مرور" })).toBeVisible();
  await expect(page.getByRole("link", { name: "ساخت حساب و ذخیره‌ی نتیجه" })).toHaveCount(0);
});

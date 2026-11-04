import { expect, test } from "@playwright/test";

import { toFaDigits } from "../lib/fa";

// S9 smoke: the whole first-day path in one go. Sign up, take the placement exam with stub
// answers (no to every word, «نمی‌دانم» to every question), study one card, open the Memory
// Field and find that card on it.
test("signup → placement → study one card → memory field", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const keyboard = testInfo.project.name === "desktop";
  await page.route("https://youglish.com/**", (route) => route.abort());

  await page.goto("/signup");
  const form = page.locator("form").filter({ visible: true });
  await form.getByLabel("نام کاربری").fill(`sm_${testInfo.project.name.replace(/\W/g, "")}_${Date.now().toString(36)}`);
  await form.getByLabel("رمز عبور", { exact: true }).fill("correct-horse-1");
  await form.getByRole("button", { name: "ساخت حساب" }).click();
  await expect(page).toHaveURL("/dashboard");

  await page.getByRole("link", { name: "آزمون تعیین سطح" }).click();
  await page.getByRole("button", { name: "شروع آزمون" }).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuemax", "80");
  const no = page.getByRole("button", { name: "نمی‌شناسم" });
  for (let i = 0; i < 80; i++) {
    if (keyboard) await page.keyboard.press("ArrowLeft");
    else await no.click();
  }
  for (let n = 1; n <= 12; n++) {
    await expect(page.getByText(`پرسش ${toFaDigits(n)} از ${toFaDigits(12)}`)).toBeVisible();
    await page.getByRole("button", { name: "نمی‌دانم" }).click();
  }
  await expect(page.getByRole("heading", { name: "نتیجه‌ی آزمون تعیین سطح" })).toBeVisible();

  // With a placement result, onboarding defaults to "auto" (words picked from the estimate).
  await page.getByRole("link", { name: "شروع مرور" }).click();
  await page.getByRole("button", { name: "شروع یادگیری" }).click();
  const progress = page.getByRole("progressbar", { name: "پیشرفت جلسه" });
  await expect(progress).toHaveAttribute("aria-valuenow", "0");
  const headword = await page.getByRole("heading", { level: 2 }).first().textContent();

  await page.getByRole("button", { name: /نمایش پاسخ/ }).click();
  const saved = page.waitForResponse((r) => r.url().includes("/api/study/review") && r.ok());
  await page.getByRole("button", { name: /^خوب، مرور بعدی/ }).click();
  await saved;
  await expect(progress).toHaveAttribute("aria-valuenow", "1");

  // goto, not the tab bar: on phones the dev server's overlay badge covers the tab bar.
  await page.goto("/memory");
  await expect(page.getByRole("heading", { name: "میدان حافظه" })).toBeVisible();
  const chart = page.getByRole("img", { name: /^میدان حافظه:/ });
  await expect(chart.locator("[data-layer=dots] circle")).toHaveCount(1);
  await expect(page.getByRole("complementary").getByRole("button")).toHaveText(new RegExp(headword!.trim()));
});

import { expect, test } from "@playwright/test";

// S8: the landing page for visitors, the dashboard for users, and settings that persist.
test("visitors see the landing page; its CTA opens the placement exam", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1, name: "هر واژه، درست پیش از فراموشی" })).toBeVisible();
  await expect(page.getByRole("img", { name: /دو منحنی یادآوری/ })).toBeVisible();
  await expect(page.getByRole("list").filter({ has: page.getByRole("heading", { level: 2 }) }).getByRole("listitem")).toHaveCount(3);
  await page.getByRole("link", { name: "آزمون تعیین سطح", exact: true }).click();
  await expect(page).toHaveURL("/placement");
});

test("dashboard: due today, counts, trend, heatmap and bank progress", async ({ page }, testInfo) => {
  const username = `db_${testInfo.project.name.replace(/\W/g, "")}_${Date.now().toString(36)}`;
  await page.request.post("/api/auth/register", { data: { username, password: "correct-horse-1" } });
  await page.request.patch("/api/me", { data: { study_bank: "504", daily_goal: 5, onboarded: true } });
  const words = await (await page.request.get("/api/banks/504/words?lesson=1")).json();
  for (const word of words.slice(0, 2)) {
    await page.request.post("/api/study/review", { data: { word_id: word.id, rating: 3 } });
  }

  await page.goto("/");
  await expect(page).toHaveURL("/dashboard");
  const today = page.getByRole("region", { name: "برنامه‌ی امروز" });
  await expect(today).toContainText("۳ واژه‌ی نو"); // goal 5, two started
  await expect(today.getByRole("link", { name: "شروع مرور" })).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: "۲" })).toHaveCount(1); // learning: 2

  await expect(page.getByRole("link", { name: "آزمون تعیین سطح" })).toBeVisible(); // no exam yet
  await expect(page.getByText("بعد از اولین واژه‌ای که آموخته شود")).toBeVisible();

  const heatmap = page.getByRole("img", { name: /هفته‌ی گذشته ۱ روز مرور کرده‌اید؛ ۱ روز پیاپی تا امروز/ });
  await expect(heatmap).toBeVisible();
  await expect(heatmap.getByText(/آبان|آذر|مهر/).first()).toBeVisible(); // Jalali month names

  await expect(page.getByRole("img", { name: /: ۰ از ۵۰۴ واژه آموخته، ۲ شروع‌شده/ })).toBeVisible();
});

test("settings: daily goal, theme and autoplay are saved to the account", async ({ page }, testInfo) => {
  const username = `se_${testInfo.project.name.replace(/\W/g, "")}_${Date.now().toString(36)}`;
  await page.request.post("/api/auth/register", { data: { username, password: "correct-horse-1" } });

  await page.goto("/dashboard");
  await page.getByRole("link", { name: "تنظیمات" }).filter({ visible: true }).click();
  await expect(page).toHaveURL("/settings");

  const goal = page.getByRole("radio", { name: /۱۰/ });
  await page.locator("label", { has: goal }).click();
  await expect(page.getByRole("status")).toHaveText("ذخیره شد.");
  await page.locator("label", { has: page.getByRole("radio", { name: "تیره" }) }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const autoplay = page.getByRole("switch", { name: "پخش خودکار تلفظ" });
  await expect(autoplay).toHaveAttribute("aria-checked", "false");
  await autoplay.click();
  await expect(autoplay).toHaveAttribute("aria-checked", "true");

  await expect.poll(async () => (await (await page.request.get("/api/me")).json()).audio_autoplay).toBe(true);
  const me = await (await page.request.get("/api/me")).json();
  expect(me.daily_goal).toBe(10);
  expect(me.theme).toBe("dark");

  await page.reload();
  await expect(page.getByRole("radio", { name: /۱۰/ })).toBeChecked();
  await expect(page.getByRole("switch", { name: "پخش خودکار تلفظ" })).toHaveAttribute("aria-checked", "true");
});

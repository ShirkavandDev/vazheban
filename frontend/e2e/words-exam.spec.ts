import { expect, type Page, test } from "@playwright/test";

// S11: words learned show up on /words; "learn more" past the daily goal; a full exam with
// instant right/wrong feedback, then the missed words go back into today's review.

async function learnFive(page: Page, prefix: string, project: string) {
  const username = `${prefix}_${project.replace(/\W/g, "")}_${Date.now().toString(36)}`;
  await page.request.post("/api/auth/register", { data: { username, password: "correct-horse-1" } });
  await page.request.patch("/api/me", { data: { study_bank: "504", study_lesson: 1, daily_goal: 5, onboarded: true } });
  await page.goto("/study");
  for (let i = 0; i < 5; i++) {
    await page.getByRole("button", { name: "نمایش پاسخ" }).click();
    await page.getByRole("button", { name: /^خوب،/ }).click();
  }
  await expect(page.getByRole("heading", { name: "مرور امروز تمام شد" })).toBeVisible();
}

test("learn more after the goal, then the words page lists, filters and opens them", async ({ page }, info) => {
  test.setTimeout(90_000);
  await learnFive(page, "wd", info.project.name);

  // The goal is a floor: one more word, on request.
  await expect(page.getByRole("heading", { name: "می‌خواهید واژه‌ی بیشتری یاد بگیرید؟" })).toBeVisible();
  await page.getByRole("button", { name: "یک واژه‌ی دیگر" }).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuemax", "1");
  await page.getByRole("button", { name: "نمایش پاسخ" }).click();
  await page.getByRole("button", { name: /^خوب،/ }).click();
  await expect(page.getByRole("heading", { name: "مرور امروز تمام شد" })).toBeVisible();

  await page.goto("/words");
  const list = page.getByRole("tabpanel");
  await expect(page.getByText("۶ واژه در دست یادگیری")).toBeVisible();
  await expect(list.getByRole("button", { name: /abandon/ })).toBeVisible();
  await page.getByRole("searchbox").fill("مشتاق"); // Persian meaning of keen
  await expect(list.getByRole("button", { name: /keen/ })).toBeVisible();
  await expect(list.getByRole("button", { name: /abandon/ })).toHaveCount(0);
  await list.getByRole("button", { name: /keen/ }).click();
  const drawer = page.getByRole("dialog", { name: "کارت keen" });
  await expect(drawer.getByText("یادآوری امروز")).toBeVisible();
  await drawer.getByRole("button", { name: "بستن" }).click();

  // Banks: lesson 1 shows six started words and six new ones.
  await page.getByRole("tab", { name: "بانک‌های واژه" }).click();
  await expect(page.getByText("درس ۱: ۶ از ۱۲ واژه شروع‌شده")).toBeVisible();
  await expect(page.getByText("واژه‌های نوِ شما از همین‌جا می‌آیند.")).toBeVisible();
});

test("an exam with instant feedback, results, and missed words back in review", async ({ page }, info) => {
  test.setTimeout(120_000);
  await learnFive(page, "ex", info.project.name);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/exam");
  await page.locator("label", { has: page.getByRole("radio", { name: /معنی فارسی/ }) }).click();
  await page.locator("label", { has: page.getByRole("radio", { name: "۵", exact: true }) }).click();
  await page.getByRole("button", { name: "شروع آزمون" }).click();

  // Always pick the first option: some right, some wrong; both show feedback at once.
  for (let i = 1; i <= 5; i++) {
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuetext", `${"۰۱۲۳۴۵"[i]} از ۵`);
    await page.getByRole("list", { name: "گزینه‌ها" }).getByRole("button").first().click();
    const feedback = page.getByText(/^(درست است|این بار نه)$/);
    await expect(feedback).toBeVisible();
    // A right answer moves on by itself; the button skips the wait either way.
    await page.getByRole("button", { name: /^(ادامه|دیدن نتیجه)/ }).click({ timeout: 2_000 }).catch(() => {});
  }

  await expect(page.getByText(/^[۰-۵] از ۵$/).first()).toBeVisible();
  const missed = page.getByRole("heading", { name: "واژه‌هایی که باید مرور شوند" });
  if (await missed.isVisible()) {
    await page.getByRole("button", { name: "افزودن به مرور امروز" }).click();
    await expect(page.getByText(/واژه به مرور امروز اضافه شد/)).toBeVisible();
    await page.getByRole("link", { name: "رفتن به مرور" }).click();
    await expect(page.getByRole("button", { name: "نمایش پاسخ" })).toBeVisible();
  }

  await page.goto("/exam");
  await expect(page.getByRole("heading", { name: "آزمون‌های اخیر" })).toBeVisible();
  expect(errors).toEqual([]);
});

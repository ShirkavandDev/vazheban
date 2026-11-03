import { expect, test } from "@playwright/test";

// S6: onboarding (504, 5 a day), then a whole session: Again on the first card brings it back
// later in the same session, everything else Good, then the summary. Desktop uses the keyboard
// (Space, 1–4), phones tap. YouGlish is blocked here, as it is in Iran without a VPN.
test("onboarding, then a full study session with an in-session repeat", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const keyboard = testInfo.project.name === "desktop";
  await page.route("https://youglish.com/**", (route) => route.abort());

  const username = `st_${testInfo.project.name.replace(/\W/g, "")}_${Date.now().toString(36)}`;
  await page.request.post("/api/auth/register", { data: { username, password: "correct-horse-1" } });

  await page.goto("/");
  await page.getByRole("link", { name: "انتخاب واژه‌ها و شروع" }).click();
  await expect(page.getByRole("heading", { name: "از کجا شروع کنیم؟" })).toBeVisible();
  const start = page.getByRole("button", { name: "شروع یادگیری" });
  await expect(start).toBeDisabled(); // no placement result: the user has to pick a bank
  await page.getByRole("radio", { name: /۵۰۴|504/ }).check();
  // The goal radios are visually hidden inside their cards: click the card, as a user does.
  const five = page.getByRole("radio", { name: "۵ آرام" });
  await page.locator("label", { has: five }).click();
  await expect(five).toBeChecked();
  await start.click();

  const progress = page.getByRole("progressbar");
  await expect(progress).toHaveAttribute("aria-valuemax", "5");
  await expect(page.getByRole("heading", { name: "abandon" })).toBeVisible();

  const flip = async () => {
    if (keyboard) await page.keyboard.press("Space");
    else await page.getByRole("button", { name: "نمایش پاسخ" }).click();
  };
  const rate = async (n: 1 | 3, label: string) => {
    if (keyboard) await page.keyboard.press(String(n));
    else await page.getByRole("button", { name: new RegExp(`^${label}،`) }).click();
  };

  // First card: back face, the movies tab, then Again.
  await flip();
  await expect(page.getByRole("tab", { name: "معنی و کاربرد" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: /^خوب، مرور بعدی:/ })).toBeVisible();
  await page.getByRole("tab", { name: "در فیلم‌ها و گفتار واقعی" }).click();
  await expect(page.getByText(/ویدیوهای YouGlish باز نشد/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("link", { name: /PlayPhrase/ })).toHaveAttribute(
    "href",
    "https://www.playphrase.me/#/search?q=abandon",
  );
  await expect(page.getByRole("link", { name: /Yarn/ })).toHaveAttribute("href", "https://getyarn.io/yarn-find?text=abandon");
  await rate(1, "دوباره");

  // The Again card comes back once, marked as a repeat; Good clears it.
  await expect(progress).toHaveAttribute("aria-valuemax", "6");
  let repeats = 0;
  for (let i = 0; i < 5; i++) {
    await expect(page.getByRole("button", { name: "نمایش پاسخ" })).toBeVisible();
    if (await page.getByText("دوباره، در همین جلسه").isVisible()) {
      repeats++;
      await expect(page.getByRole("heading", { name: "abandon" })).toBeVisible();
    }
    await flip();
    await rate(3, "خوب");
  }
  expect(repeats).toBe(1);

  await expect(page.getByRole("heading", { name: "مرور امروز تمام شد" })).toBeVisible();
  const stat = (label: string) => page.locator("dl > div").filter({ has: page.getByText(label, { exact: true }) }).locator("dd");
  await expect(stat("پاسخ")).toHaveText("۶");
  await expect(stat("واژه‌ی نو")).toHaveText("۵");
  await expect(stat("تکرار در همین جلسه")).toHaveText("۱");

  // Saved on the server: nothing left for today.
  await page.getByRole("button", { name: "کارت تازه‌ای مانده؟" }).click();
  await expect(page.getByRole("heading", { name: "برای امروز کارتی نمانده" })).toBeVisible();
});

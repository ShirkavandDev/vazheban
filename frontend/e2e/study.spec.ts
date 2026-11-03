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

  await page.goto("/dashboard");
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
  await page.getByRole("tab", { name: "حافظه‌ی من" }).click();
  await expect(page.getByText(/این واژه تازه است/)).toBeVisible(); // no card yet: no history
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

// A stand-in for youglish.com/public/emb/widget.js. Like the real one, close() looks its
// container up by id, so closing after React removed the card throws (the S6 crash).
const FAKE_YOUGLISH = `
window.YG = { Widget: function (id, options) {
  this.fetch = function (query) {
    document.getElementById(id).innerHTML = '<p>fake clip: ' + query + '</p>';
    options.events.onFetchDone({ totalResult: 1 });
    options.events.onPlayerReady();
  };
  this.close = function () { document.getElementById(id).innerHTML = ''; };
} };
window.onYouglishAPIReady();
`;

test("rating a card with the YouGlish widget open goes to the next card", async ({ page }, testInfo) => {
  await page.route("https://youglish.com/public/emb/widget.js", (route) =>
    route.fulfill({ contentType: "text/javascript", body: FAKE_YOUGLISH }),
  );
  const username = `yg_${testInfo.project.name.replace(/\W/g, "")}_${Date.now().toString(36)}`;
  await page.request.post("/api/auth/register", { data: { username, password: "correct-horse-1" } });
  await page.request.patch("/api/me", { data: { onboarded: true, study_bank: "504", study_lesson: 1 } });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/study");
  await page.getByRole("button", { name: "نمایش پاسخ" }).click();
  await page.getByRole("tab", { name: "در فیلم‌ها و گفتار واقعی" }).click();
  await expect(page.getByText("fake clip: abandon")).toBeVisible();
  await expect(page.getByRole("link", { name: "Powered by YouGlish" })).toBeVisible();

  await page.getByRole("button", { name: /^خوب،/ }).click();
  await expect(page.getByRole("heading", { name: "keen" })).toBeVisible();
  expect(errors).toEqual([]);
});

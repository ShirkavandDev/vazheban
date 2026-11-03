import { expect, test } from "@playwright/test";

// S7: a user with three reviewed words sees three dots, slides 30 days ahead (all of them fall
// into the due zone), opens a card from the weakest list and from a dot, and sees its history.
test("memory field: slider, Ebbinghaus, weakest list and card drawer", async ({ page }, testInfo) => {
  test.setTimeout(60_000);
  const username = `mf_${testInfo.project.name.replace(/\W/g, "")}_${Date.now().toString(36)}`;
  await page.request.post("/api/auth/register", { data: { username, password: "correct-horse-1" } });
  const words = await (await page.request.get("/api/banks/504/words?lesson=1")).json();
  for (const word of words.slice(0, 3)) {
    await page.request.post("/api/study/review", { data: { word_id: word.id, rating: 3 } });
  }

  await page.goto("/memory");
  await expect(page.getByRole("heading", { name: "میدان حافظه" })).toBeVisible();
  const chart = page.getByRole("img", { name: /^میدان حافظه:/ });
  await expect(chart).toHaveAccessibleName("میدان حافظه: ۳ واژه، ۰ واژه زیر ۹۰٪");
  await expect(chart.locator("[data-layer=dots] circle")).toHaveCount(3);
  await expect(page.getByText("۰ واژه همین حالا وقت مرور دارد.")).toBeVisible();

  await page.getByRole("button", { name: "۳۰ روز بعد" }).click();
  await expect(page.getByText("۳۰ روز بعد، بدون مرور: ۳ واژه از ۳ زیر ۹۰٪ است.")).toBeVisible();
  await expect(chart).toHaveAccessibleName("میدان حافظه: ۳ واژه، ۳ واژه زیر ۹۰٪");
  await expect(page.getByLabel("نگاه به آینده، بدون مرور: ۳۰ روز بعد")).toHaveValue("30");

  await page.getByRole("switch", { name: "منحنی ابینگهاوس" }).check();
  await expect(page.getByText(/آزمایش ابینگهاوس \(۱۸۸۵\)/)).toBeVisible();
  await expect(chart.getByText("ابینگهاوس، بدون مرور")).toBeVisible();

  const list = page.getByRole("complementary").filter({ has: page.getByRole("heading", { name: "ضعیف‌ترین‌ها اول" }) });
  await expect(list.getByRole("button")).toHaveCount(3);
  await list.getByRole("button").first().click();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByRole("tab", { name: "حافظه‌ی من" })).toHaveAttribute("aria-selected", "true");
  await expect(drawer.getByRole("img", { name: /^۱ مرور؛/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();

  await page.getByRole("button", { name: "امروز" }).click();
  await chart.locator("[data-layer=dots] circle").last().click(); // the three dots overlap
  await expect(drawer.getByRole("tab", { name: "حافظه‌ی من" })).toHaveAttribute("aria-selected", "true");
  await drawer.getByRole("button", { name: "بستن" }).click();
  await expect(drawer).toBeHidden();
});

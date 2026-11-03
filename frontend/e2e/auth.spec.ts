import { expect, test } from "@playwright/test";

// Smoke test for S4: sign up, log out, log in, and the protected-route redirect.
test("sign up, log out, log in", async ({ page }, testInfo) => {
  // Cache Components keeps recently visited routes mounted but hidden (React <Activity>),
  // so the login and signup forms can both be in the DOM: always use the visible one.
  const form = () => page.locator("form").filter({ visible: true });
  const username = `e2e_${testInfo.project.name.replace(/\W/g, "")}_${Date.now().toString(36)}`;
  const password = "correct-horse-1";

  await page.goto("/study");
  await expect(page).toHaveURL(/\/login\?next=%2Fstudy$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");

  await page.getByRole("link", { name: "ساخت حساب" }).click();
  await expect(page.getByRole("heading", { name: "ساخت حساب" })).toBeVisible();

  // Client-side validation in Persian
  await form().getByLabel("نام کاربری").fill("ab");
  await form().getByLabel("رمز عبور", { exact: true }).fill("short");
  await form().getByRole("button", { name: "ساخت حساب" }).click();
  await expect(page.getByText("نام کاربری باید ۳ تا ۳۲ نویسه باشد.")).toBeVisible();
  await expect(page.getByText("رمز عبور باید دست‌کم ۸ نویسه باشد.")).toBeVisible();

  await form().getByLabel("نام کاربری").fill(username);
  await form().getByLabel("رمز عبور", { exact: true }).fill(password);
  await form().getByRole("button", { name: "ساخت حساب" }).click();
  await expect(page).toHaveURL("/dashboard");
  await expect(page.getByRole("heading", { name: `سلام، ${username}` })).toBeVisible();

  // Navigation is visible for this viewport (tab bar on phones, rail on desktop)
  await page.getByRole("link", { name: "مرور" }).filter({ visible: true }).click();
  await expect(page).toHaveURL("/study");

  await page.getByRole("button", { name: "خروج از حساب" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/login/);

  // Taken username → Persian error from the API's detail code
  await page.goto("/signup");
  await form().getByLabel("نام کاربری").fill(username);
  await form().getByLabel("رمز عبور", { exact: true }).fill(password);
  await form().getByRole("button", { name: "ساخت حساب" }).click();
  await expect(form().getByRole("alert")).toContainText("این نام کاربری گرفته شده است");

  await page.goto("/login");
  await form().getByLabel("رمز عبور", { exact: true }).fill("wrong-password");
  await form().getByLabel("نام کاربری").fill(username);
  await form().getByRole("button", { name: "ورود" }).click();
  await expect(form().getByRole("alert")).toContainText("نام کاربری یا رمز عبور درست نیست");

  await form().getByLabel("رمز عبور", { exact: true }).fill(password);
  await form().getByRole("button", { name: "ورود" }).click();
  await expect(page).toHaveURL("/dashboard");
  await expect(page.getByRole("heading", { name: `سلام، ${username}` })).toBeVisible();

  // Signed-in visitors skip the login page
  await page.goto("/login");
  await expect(page).toHaveURL("/dashboard");
});

test("an invalid session cookie ends on the login page", async ({ page, context }) => {
  await context.addCookies([{ name: "vb_session", value: "garbage", url: "http://localhost:3000" }]);
  await page.goto("/words");
  // /me → 401 → logout → /login
  await expect(page).toHaveURL(/\/login\?next=%2Fwords/);
  expect((await context.cookies()).find((c) => c.name === "vb_session")).toBeUndefined();
});

test("styleguide is public and has both themes", async ({ page }) => {
  await page.goto("/styleguide");
  await expect(page.locator('[data-theme="light"]')).toBeVisible();
  await expect(page.locator('[data-theme="dark"]')).toBeVisible();
});

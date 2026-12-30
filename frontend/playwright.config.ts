import { defineConfig, devices } from "@playwright/test";

// Uses the installed Google Chrome (channel "chrome"), so no browser download is needed.
// Starts (or reuses) the FastAPI backend and the Next dev server.
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  retries: 0,
  reporter: "list",
  expect: { timeout: 10_000 }, // the dev server compiles each route on its first visit
  use: {
    baseURL: "http://localhost:3000",
    channel: "chrome",
    locale: "fa-IR",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 1280, height: 800 } } },
    {
      name: "mobile-390",
      use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
  ],
  webServer: [
    {
      // Each run logs in several times; the real limit is 5/min per IP. A backend you started
      // yourself is reused as is, so then run e2e at most about once a minute.
      command: "uv run uvicorn app.main:app --port 8000",
      cwd: "../backend",
      env: { LOGIN_RATE_PER_MIN: "1000" },
      url: "http://localhost:8000/healthz",
      reuseExistingServer: true,
    },
    {
      command: "npm run dev",
      url: "http://localhost:3000/styleguide",
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});

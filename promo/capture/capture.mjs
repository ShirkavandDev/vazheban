// S12: records the promo clips (PLAN.md Part 6, scenes 3–6) from the LOCAL app.
//
//   npm run capture                       # every clip, desktop 1920×1080 and phone 390×844
//   npm run capture -- --device phone --only study,memory
//   npm run capture -- --base http://localhost:3000 --no-reset --headed
//
// Needs the backend on :8000 (LOGIN_RATE_PER_MIN high enough) and the frontend on :3000 —
// preferably `npm run build && npm start` (smooth animations, no Next dev badge). Uses the
// installed Google Chrome. Output: public/clips/<device>/<clip>.mp4 + .json (tap/drag events
// in CSS pixels, for tap rings in the composition) and public/clips/manifest.json.
//
// Deterministic: fixed viewports, theme, locale and timezone; the demo user is re-seeded
// (`app.demo_seed`, fixed RNG seed) before each device's signed-in clips, because studying
// changes it; placement answers follow a fixed rule on words.json; every pause is scripted.
// Headless Chrome draws no cursor, and clicks jump straight to their target.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "playwright-core";

import { startRecording, startStepRecording } from "./recorder.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROMO = path.resolve(HERE, "..");
const ROOT = path.resolve(PROMO, "..");
const OUT = path.join(PROMO, "public", "clips");
const TMP = path.join(HERE, ".tmp");

const DEVICES = {
  desktop: { viewport: { width: 1920, height: 1080 }, dpr: 1, mobile: false },
  phone: { viewport: { width: 390, height: 844 }, dpr: 2, mobile: true },
};
const CLIPS = ["placement", "dashboard", "memory", "study", "memory-after"];

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const BASE = opt("base", "http://localhost:3000");
const devices = opt("device", "desktop,phone").split(",");
const only = new Set(opt("only", CLIPS.join(",")).split(","));
const reset = !args.includes("--no-reset");
// The promo shows a Persian learner name (demo_seed bypasses the sign-up username rule).
const DEMO = { username: process.env.DEMO_USERNAME ?? "نیایش", password: process.env.DEMO_PASSWORD ?? "demo-vazheban" };
const blockYouglish = args.includes("--block-youglish");

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- A fixed "intermediate learner" for the placement exam ---------------------------------
const words = JSON.parse(readFileSync(path.join(ROOT, "data/build/words.json"), "utf8"));
const pseudo = new Set(JSON.parse(readFileSync(path.join(ROOT, "data/build/pseudowords.json"), "utf8")));
const byLemma = new Map(words.map((w) => [w.lemma.toLowerCase(), w]));
function knows(text) {
  const w = byLemma.get(text.trim().toLowerCase());
  if (!w || pseudo.has(text.trim().toLowerCase())) return false;
  const lesson504 = w.banks.find((b) => b.slug === "504")?.lesson;
  return w.freq_rank <= 2200 || (lesson504 !== undefined && lesson504 <= 14);
}

// ---- Helpers ---------------------------------------------------------------------------------
function runDemoSeed() {
  console.log("  re-seeding the demo user (app.demo_seed)…");
  const r = spawnSync("uv", ["run", "python", "-m", "app.demo_seed"], {
    cwd: path.join(ROOT, "backend"),
    encoding: "utf8",
    shell: true,
    env: { ...process.env, DEMO_USERNAME: DEMO.username, PYTHONIOENCODING: "utf-8" },
  });
  if (r.status !== 0) throw new Error(`demo_seed failed:\n${r.stderr}`);
}

async function settle(page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await wait(700);
}

/** Smooth, eased scroll driven by rAF in the page, so it looks the same every run. */
async function smoothScroll(page, rec, toY, ms) {
  const from = await page.evaluate(() => window.scrollY);
  const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const to = Math.max(0, Math.min(toY === "bottom" ? max : toY, max));
  rec?.log({ type: "scroll", from, to, ms });
  await page.evaluate(
    ([from, to, ms]) =>
      new Promise((done) => {
        const t0 = performance.now();
        const step = (now) => {
          const x = Math.min((now - t0) / ms, 1);
          const e = x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
          window.scrollTo(0, from + (to - from) * e);
          if (x < 1) requestAnimationFrame(step);
          else done();
        };
        requestAnimationFrame(step);
      }),
    [from, to, ms],
  );
}

function makeTap(page, device) {
  return async (rec, locator, label) => {
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    if (rec && box) rec.log({ type: "tap", label, x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2), w: Math.round(box.width), h: Math.round(box.height) });
    if (device.mobile) await locator.tap();
    else await locator.click();
  };
}

async function newContext(browser, device) {
  const context = await browser.newContext({
    baseURL: BASE,
    viewport: device.viewport,
    deviceScaleFactor: device.dpr,
    isMobile: device.mobile,
    hasTouch: device.mobile,
    locale: "fa-IR",
    timezoneId: "Asia/Tehran",
    colorScheme: "light",
    reducedMotion: "no-preference",
  });
  // Capture-only cosmetics: no scrollbars. --block-youglish shows the app as in Iran without a VPN.
  await context.addInitScript(() => {
    addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = "html{scrollbar-width:none}::-webkit-scrollbar{display:none}";
      document.head.append(s);
    });
  });
  if (blockYouglish) await context.route("https://youglish.com/**", (route) => route.abort());
  return context;
}

// ---- Clips -----------------------------------------------------------------------------------
// Each returns the list of recorded clip metas. `rec(name)` starts a recording.

async function placement({ page, tap, rec }) {
  await page.goto("/placement");
  await page.getByRole("button", { name: "شروع آزمون" }).waitFor();
  await settle(page);
  const word = page.locator("main bdi[lang=en]").first();

  // Clip 1: intro → start → the first 14 yes/no words at a reading pace.
  let r = await rec("placement-yesno");
  await wait(1500);
  await tap(r, page.getByRole("button", { name: "شروع آزمون" }), "start");
  const progress = page.getByRole("progressbar");
  await progress.waitFor();
  await wait(900);
  const answerYesNo = async (recording) => {
    const text = await word.innerText();
    const yes = knows(text);
    const button = page.getByRole("button", { name: yes ? "می‌شناسم" : "نمی‌شناسم", exact: true });
    await tap(recording, button, yes ? "yes" : "no");
  };
  for (let i = 0; i < 14; i++) {
    await answerYesNo(r);
    await wait(i < 3 ? 1100 : 750);
  }
  const metas = [await r.stop(r.out)];

  // Off camera: the rest of stage 1, quickly.
  const total = Number(await progress.getAttribute("aria-valuemax"));
  for (let i = 14; i < total; i++) {
    await page.waitForFunction((n) => document.querySelector("[role=progressbar]")?.getAttribute("aria-valuenow") === String(n), i);
    await answerYesNo(null);
  }

  // Clip 2: the first 4 multiple-choice questions.
  await page.getByRole("heading", { name: /مرحله‌ی دوم/ }).waitFor({ timeout: 20_000 });
  await page.locator("main li button").nth(4).waitFor();
  await wait(500);
  const question = page.getByText(/^پرسش .+ از .+$/);
  const resultHeading = page.getByRole("heading", { name: "نتیجه‌ی آزمون تعیین سطح" });
  const faNum = (s) => Number(s.replace(/[۰-۹]/g, (c) => "۰۱۲۳۴۵۶۷۸۹".indexOf(c)));
  /** Answers the current question; resolves when the next one (or the result) is on screen. */
  const answerMc = async (recording) => {
    const before = await question.innerText();
    const lemma = (await word.innerText()).trim();
    const options = page.locator("main li button");
    await options.nth(4).waitFor();
    let pick = options.nth(4); // «نمی‌دانم»
    if (knows(lemma)) {
      const meanings = byLemma.get(lemma.toLowerCase())?.fa_meanings ?? [];
      for (let i = 0; i < 4; i++) {
        const text = (await options.nth(i).evaluate((el) => el.lastChild?.textContent ?? "")).trim();
        if (text && meanings.some((m) => text.includes(m) || m.includes(text))) pick = options.nth(i);
      }
    }
    await tap(recording, pick, "answer");
    await page.waitForFunction(
      (b) => !document.body.innerText.includes(b) || !!document.querySelector("main h1, main h2")?.textContent?.includes("نتیجه"),
      before,
      { timeout: 20_000 },
    );
  };
  r = await rec("placement-mc");
  await wait(1200);
  for (let i = 0; i < 4; i++) {
    await answerMc(r);
    await wait(1300);
  }
  metas.push(await r.stop(r.out));

  // Off camera: all but the last question ("پرسش n از m"; m can grow from 12 to 15).
  for (;;) {
    const [n, m] = (await question.innerText()).match(/[۰-۹0-9]+/g).map(faNum);
    if (n === m) break;
    await answerMc(null);
  }

  // Clip 3: the last answer, then the result counting up and the level bands.
  r = await rec("placement-result");
  await wait(900);
  while (!(await resultHeading.isVisible())) {
    await answerMc(r);
    await wait(300);
  }
  await wait(4500);
  await smoothScroll(page, r, "bottom", 2500);
  await wait(2000);
  metas.push(await r.stop(r.out));
  return metas;
}

async function dashboard({ page, tap, rec }) {
  await page.request.patch("/api/me", { data: { theme: "light" } });
  await page.goto("/dashboard");
  await page.getByRole("region", { name: "برنامه‌ی امروز" }).waitFor();
  await settle(page);
  const r = await rec("dashboard");
  await wait(1800);
  await smoothScroll(page, r, "bottom", 5000);
  await wait(1200);
  await smoothScroll(page, r, 0, 2200);
  await wait(1000);
  // system → light → dark: the account is "light", so one tap turns it dark.
  await tap(r, page.getByRole("button", { name: /برای تغییر بزنید/ }).filter({ visible: true }), "theme-dark");
  await wait(3000);
  const meta = await r.stop(r.out);
  await page.request.patch("/api/me", { data: { theme: "light" } });
  return [meta];
}

/**
 * The Memory Field on Playwright's fake clock, one screenshot per frame. A live drag is choppy
 * (the slider moves in whole days and the page lags while 60 dots re-glide each step), so the
 * clip uses the presets: one 0.5 s glide to "30 days" and one back, filmed in slow motion.
 */
async function memory({ page, rec, recSteps }, name = "memory") {
  if (name === "memory") await page.clock.install();
  await page.goto("/memory");
  const chart = page.getByRole("img", { name: /^میدان حافظه:/ });
  await chart.waitFor();
  await settle(page);
  await page.locator("#mf-days").scrollIntoViewIfNeeded();
  if (name === "memory-after") {
    const r = await rec(name);
    await wait(4000);
    return [await r.stop(r.out)];
  }
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  const r = await recSteps(name);
  const SLOW = 4; // the app's 0.5 s glide → 2 s
  const film = async (seconds, slow = 1) => {
    for (let i = 0; i < Math.round(seconds * 30); i++) {
      await page.clock.runFor(1000 / 30 / slow);
      await wait(15); // real time for fetches / React commits
      await r.frame();
    }
  };
  // Mouse clicks: Playwright's own click waits for rAF, which is paused.
  const press = async (label, buttonName) => {
    const box = await page.getByRole("button", { name: buttonName, exact: true }).boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    r.log({ type: "tap", label, x: Math.round(x), y: Math.round(y), w: Math.round(box.width), h: Math.round(box.height) });
    await page.mouse.click(x, y);
  };
  // Long holds: the composition trims the clip to its scene (10–14 s depending on the track).
  await film(1.6);
  await press("preset-30", "۳۰ روز بعد");
  await film(2.4, SLOW);
  await film(3.6);
  await press("preset-0", "امروز");
  await film(2.4, SLOW);
  await film(4.4);
  return [await r.stop(r.out)];
}

async function study({ page, tap, rec }) {
  await page.goto("/study");
  const flip = page.getByRole("button", { name: "نمایش پاسخ" });
  await flip.waitFor();
  await settle(page);
  const r = await rec("study");
  await wait(1800);
  await tap(r, flip, "flip");
  await wait(2200);
  const speak = page.getByRole("button", { name: /^پخش تلفظ/ }).filter({ visible: true }).first();
  if (await speak.count()) {
    await tap(r, speak, "speak");
    await wait(1600);
  }
  await tap(r, page.getByRole("tab", { name: "حافظه‌ی من" }), "tab-memory");
  await wait(2800);
  await tap(r, page.getByRole("tab", { name: "در فیلم‌ها" }), "tab-movies");
  await wait(blockYouglish ? 6000 : 9000); // room for a movie clip (blocked) or YouGlish to play
  await tap(r, page.getByRole("button", { name: /^خوب،/ }), "good");
  for (let i = 0; i < 2; i++) {
    await flip.waitFor();
    await wait(1600);
    await tap(r, flip, "flip");
    await wait(2200);
    await tap(r, page.getByRole("button", { name: /^خوب،/ }), "good");
  }
  await wait(1500);
  return [await r.stop(r.out)];
}

// ---- Main ------------------------------------------------------------------------------------
const health = await fetch(`${BASE}/api/healthz`).catch(() => null);
if (!health?.ok) {
  console.error(`The app isn't reachable at ${BASE} (GET /api/healthz). Start the backend (:8000) and frontend (:3000) first.`);
  process.exit(1);
}

const browser = await chromium.launch({
  channel: "chrome",
  headless: !args.includes("--headed"),
  args: ["--autoplay-policy=no-user-gesture-required"], // YouGlish autoStart, with sound
});
const manifestPath = path.join(OUT, "manifest.json");
let manifest = {};
try {
  manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
} catch {
  // first run: no manifest yet
}

try {
  for (const deviceName of devices) {
    const device = DEVICES[deviceName];
    if (!device) throw new Error(`unknown device ${deviceName}`);
    console.log(`\n${deviceName} ${device.viewport.width}×${device.viewport.height} @${device.dpr}x`);

    const run = async (context, fn, ...rest) => {
      const page = await context.newPage();
      const tap = makeTap(page, device);
      const rec = async (name) => {
        const r = await startRecording(page, { name: `${deviceName}-${name}`, tmpDir: TMP, viewport: device.viewport, dpr: device.dpr });
        r.out = path.join(OUT, deviceName, `${name}.mp4`);
        return r;
      };
      const recSteps = async (name) => {
        const r = startStepRecording(page, { name: `${deviceName}-${name}`, viewport: device.viewport, dpr: device.dpr });
        r.out = path.join(OUT, deviceName, `${name}.mp4`);
        return r;
      };
      const metas = await fn({ page, tap, rec, recSteps }, ...rest);
      for (const m of metas) {
        const clip = m.name.slice(deviceName.length + 1);
        manifest[`${deviceName}/${clip}`] = { file: `clips/${deviceName}/${clip}.mp4`, duration: m.duration, viewport: m.viewport, dpr: m.dpr };
        console.log(`  ✓ ${deviceName}/${clip}.mp4  ${m.duration.toFixed(1)} s, ${m.frames} frames, ${m.events.length} events`);
      }
      await page.close();
    };

    if (only.has("placement")) {
      const guest = await newContext(browser, device);
      await run(guest, placement);
      await guest.close();
    }

    const signedIn = ["dashboard", "memory", "study", "memory-after"].filter((c) => only.has(c));
    if (signedIn.length) {
      if (reset) runDemoSeed();
      const context = await newContext(browser, device);
      const login = await context.request.post("/api/auth/login", { data: DEMO });
      if (!login.ok()) throw new Error(`demo login failed: ${login.status()} ${await login.text()}`);
      if (only.has("dashboard")) await run(context, dashboard);
      if (only.has("memory")) {
        // Own context: the fake clock is context-wide and would freeze the other clips.
        const own = await newContext(browser, device);
        await own.request.post("/api/auth/login", { data: DEMO });
        await run(own, memory);
        await own.close();
      }
      if (only.has("study")) await run(context, study);
      if (only.has("memory-after")) await run(context, memory, "memory-after");
      await context.close();
    }
  }
} finally {
  await browser.close();
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
}

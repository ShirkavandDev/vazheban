// Run: npm test (Node's built-in runner; Node strips the TypeScript types itself).
import assert from "node:assert/strict";
import { test } from "node:test";

import { formatJalali, formatNumber, formatPercent, normalisePersianInput, toFaDigits } from "./fa.ts";

test("toFaDigits swaps only digits", () => {
  assert.equal(toFaDigits(2025), "۲۰۲۵");
  assert.equal(toFaDigits("lesson 12/42"), "lesson ۱۲/۴۲");
});

test("formatNumber groups with the Persian separator", () => {
  assert.equal(formatNumber(2809), "۲٬۸۰۹");
});

test("formatPercent rounds to whole Persian percents", () => {
  assert.equal(formatPercent(0.847), "۸۵٪");
  assert.equal(formatPercent(0), "۰٪");
});

test("formatJalali uses the Solar Hijri calendar", () => {
  // 2026-11-03 at noon Tehran time = 12 Aban 1405
  const text = formatJalali("2026-11-03T08:30:00Z");
  assert.match(text, /۱۴۰۵/);
  assert.match(text, /آبان/);
  assert.match(text, /۱۲/);
});

test("normalisePersianInput fixes Arabic letters and digits", () => {
  assert.equal(normalisePersianInput("كتاب علي"), "کتاب علی");
  assert.equal(normalisePersianInput("مصطفى"), "مصطفی");
  assert.equal(normalisePersianInput("user۱۲۳"), "user123");
  assert.equal(normalisePersianInput("٤٥٦"), "456");
  assert.equal(normalisePersianInput("plain_text"), "plain_text");
});

// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";

import { bareIpa, formatInterval, newReviewId, requeueIndex, shortcutBlocked, yarnUrl } from "./study.ts";

const DAY = 86_400;

test("formatInterval uses days, then months, then years", () => {
  assert.equal(formatInterval(3600), "کمتر از یک روز");
  assert.equal(formatInterval(DAY), "۱ روز");
  assert.equal(formatInterval(12 * DAY), "۱۲ روز");
  assert.equal(formatInterval(45 * DAY), "۱٫۵ ماه");
  assert.equal(formatInterval(400 * DAY), "۱٫۱ سال");
});

test("requeueIndex goes offset after the rated card, never behind the cursor or past the end", () => {
  assert.equal(requeueIndex(2, 3, 3, 10), 5);
  assert.equal(requeueIndex(2, 3, 7, 10), 7); // the user already moved on
  assert.equal(requeueIndex(8, 4, 9, 10), 10); // near the end: goes last
});

test("bareIpa strips the slashes the data already has", () => {
  assert.equal(bareIpa("/kiːn/"), "kiːn");
  assert.equal(bareIpa("kiːn"), "kiːn");
});

test("deep links encode the word", () => {
  assert.equal(yarnUrl("give up"), "https://getyarn.io/yarn-find?text=give%20up");
});

test("shortcuts stay out of inputs; Space stays with focused buttons", () => {
  assert.equal(shortcutBlocked({ tagName: "INPUT" }, "1"), true);
  assert.equal(shortcutBlocked({ tagName: "BUTTON" }, " "), true);
  assert.equal(shortcutBlocked({ tagName: "BUTTON" }, "3"), false);
  assert.equal(shortcutBlocked({ tagName: "BODY" }, " "), false);
  assert.equal(shortcutBlocked(null, " "), false);
});

test("newReviewId is 32 hex digits and different every time", () => {
  const ids = Array.from({ length: 50 }, newReviewId);
  assert.ok(ids.every((id) => /^[0-9a-f]{32}$/.test(id)));
  assert.equal(new Set(ids).size, ids.length);
});

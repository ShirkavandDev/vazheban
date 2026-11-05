// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";

import { spellingHint, splitBlank, streakLabel, verdict } from "./exam.ts";

test("spelling hint shows the first letter and one slot per other letter", () => {
  assert.equal(spellingHint("a", 7), "a _ _ _ _ _ _");
  assert.equal(spellingHint("k", 1), "k");
});

test("the blank splits the sentence once", () => {
  assert.deepEqual(splitBlank("They _____ the car."), ["They ", " the car."]);
  assert.deepEqual(splitBlank("No gap"), ["No gap", ""]);
});

test("streaks are mentioned from three in a row", () => {
  assert.equal(streakLabel(2), null);
  assert.equal(streakLabel(3), "۳ پاسخ درست پیاپی");
});

test("verdicts get calmer, never harsher, as the score drops", () => {
  assert.equal(verdict(10, 10).title, "همه درست!");
  assert.equal(verdict(8, 10).title, "عالی");
  assert.equal(verdict(0, 10).title, "شروعِ یک مرور خوب");
  assert.equal(verdict(0, 0).title, "شروعِ یک مرور خوب");
});

// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";

import { countByFilter, dueLabel, matchesQuery, selectWords, type MyWordLike } from "./words.ts";

const word = (lemma: string, over: Partial<MyWordLike> = {}): MyWordLike => ({
  lemma,
  fa_meanings: ["معنی"],
  state: "learning",
  maturity: "learning",
  due: "2026-11-10T00:00:00Z",
  due_today: false,
  retrievability: 0.9,
  known_from_placement: false,
  created_at: "2026-11-01T00:00:00Z",
  ...over,
});

const words = [
  word("keen", { fa_meanings: ["مشتاق"], retrievability: 0.5, created_at: "2026-11-03T00:00:00Z" }),
  word("abandon", { fa_meanings: ["رها کردن", "ترک کردن"], state: "due", maturity: "review", due_today: true, due: "2026-11-04T00:00:00Z" }),
  word("time", { state: "mastered", maturity: "mastered", known_from_placement: true, retrievability: 0.97 }),
];

test("filters follow the API's state and maturity", () => {
  assert.deepEqual(countByFilter(words), { all: 3, today: 1, learning: 1, learned: 2, mastered: 1, placement: 1 });
  const learned = selectWords(words, { filter: "learned", query: "", sort: "alpha" });
  assert.deepEqual(learned.map((w) => w.lemma), ["abandon", "time"]);
});

test("search: English by prefix, Persian anywhere in a meaning, Arabic letters normalised", () => {
  assert.ok(matchesQuery(words[1], "aba"));
  assert.ok(!matchesQuery(words[1], "ban"));
  assert.ok(matchesQuery(words[1], "ترک"));
  assert.ok(matchesQuery(words[0], "مشتاق"));
  assert.ok(matchesQuery(word("x", { fa_meanings: ["کتاب"] }), "كتاب")); // Arabic kaf typed
});

test("sorts: newest, weakest, soonest due", () => {
  const by = (sort: "recent" | "weak" | "due") => selectWords(words, { filter: "all", query: "", sort }).map((w) => w.lemma);
  assert.deepEqual(by("recent"), ["keen", "abandon", "time"]);
  assert.deepEqual(by("weak"), ["keen", "abandon", "time"]);
  assert.deepEqual(by("due"), ["abandon", "keen", "time"]);
});

test("dueLabel reads like speech", () => {
  const now = Date.parse("2026-11-05T12:00:00Z");
  assert.equal(dueLabel({ due: "2026-11-05T00:00:00Z", due_today: true }, now), "امروز");
  assert.equal(dueLabel({ due: "2026-11-06T10:00:00Z", due_today: false }, now), "فردا");
  assert.equal(dueLabel({ due: "2026-11-10T12:00:00Z", due_today: false }, now), "۵ روز دیگر");
  assert.equal(dueLabel({ due: "2027-01-05T12:00:00Z", due_today: false }, now), "۲ ماه دیگر");
});

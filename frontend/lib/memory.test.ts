// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";

import { axisMax, axisTicks, dayTickLabel, nearest, offsetLabel, recallAt, weakestFirst } from "./memory.ts";

const CURVE = [
  { x: 0, r: 1 },
  { x: 0.01, r: 0.999 },
  { x: 0.1, r: 0.99 },
  { x: 1, r: 0.9 },
  { x: 10, r: 0.5 },
];

test("recallAt hits the samples and stays between neighbours", () => {
  assert.equal(recallAt(CURVE, 0), 1);
  assert.equal(recallAt(CURVE, 1), 0.9);
  const mid = recallAt(CURVE, Math.sqrt(10)); // halfway in log x
  assert.ok(Math.abs(mid - 0.7) < 1e-9);
  assert.ok(recallAt(CURVE, 0.005) < 1 && recallAt(CURVE, 0.005) > 0.999);
  assert.equal(recallAt(CURVE, 50), 0.5); // past the last sample: clamp
});

test("recallAt is monotone, so dots only ever slide down", () => {
  let prev = 1;
  for (let x = 0; x < 12; x += 0.05) {
    const r = recallAt(CURVE, x);
    assert.ok(r <= prev + 1e-12);
    prev = r;
  }
});

test("axis leaves room for the slider and labels in Persian", () => {
  assert.equal(axisMax([0, 2]), 60);
  assert.equal(axisMax([100]), 180);
  assert.deepEqual(axisTicks(60), [0, 1, 3, 7, 14, 30, 60]);
  assert.equal(dayTickLabel(7), "۷ روز");
  assert.equal(dayTickLabel(90), "۳ ماه");
  assert.equal(offsetLabel(0), "امروز");
  assert.equal(offsetLabel(30), "۳۰ روز بعد");
});

test("weakestFirst sorts by recall, then by due date", () => {
  const p = (lemma: string, retrievability: number, due: string) => ({ lemma, retrievability, due });
  const sorted = weakestFirst([p("b", 0.9, "2026-01-02"), p("a", 0.8, "2026-01-05"), p("c", 0.9, "2026-01-01")]);
  assert.deepEqual(sorted.map((x) => x.lemma), ["a", "c", "b"]);
});

test("nearest finds the closest dot within the radius", () => {
  const xs = Float64Array.from([10, 50, 52]);
  const ys = Float64Array.from([10, 50, 50]);
  assert.equal(nearest(xs, ys, 53, 51, 20), 2);
  assert.equal(nearest(xs, ys, 200, 200, 20), -1);
});

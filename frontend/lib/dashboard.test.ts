import assert from "node:assert/strict";
import { test } from "node:test";

import { activityLevel, buildHeatmap, weekRow } from "./dashboard.ts";
import { formatDay, jalaliOf, tehranToday } from "./fa.ts";

test("weeks start on Saturday", () => {
  assert.equal(weekRow("2026-11-07"), 0); // Saturday
  assert.equal(weekRow("2026-11-13"), 6); // Friday
});

test("Jalali parts and day labels don't shift with the time zone", () => {
  assert.deepEqual(jalaliOf("2026-11-04"), { year: 1405, month: 8, day: 13 });
  assert.equal(formatDay("2026-11-04"), "۱۳ آبان");
  assert.equal(tehranToday(new Date("2026-11-03T21:00:00Z")), "2026-11-04"); // 00:30 in Tehran
});

test("heatmap ends on today's week and labels Jalali month starts", () => {
  const { cells, months } = buildHeatmap([{ date: "2026-11-04", count: 12 }], "2026-11-04", 10);
  assert.equal(cells.length, 70);
  const today = cells.find((c) => c.day === "2026-11-04")!;
  assert.equal(today.col, 9);
  assert.equal(today.count, 12);
  assert.ok(cells.filter((c) => c.future).every((c) => c.col === 9));
  assert.ok(months.some((m) => m.day === "2026-10-23")); // 1 آبان 1405
});

test("activity levels", () => {
  assert.deepEqual([0, 1, 9, 10, 30, 80].map(activityLevel), [0, 1, 1, 2, 3, 4]);
});

/** Layout helpers for the dashboard (S8). The numbers come from /stats/overview; nothing here
 * decides what counts as learned or due. */
import { jalaliOf } from "./fa.ts";

const DAY_MS = 86_400_000;

const toDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const fromDay = (day: string) => Date.parse(`${day}T00:00:00Z`);

/** Persian weeks start on Saturday: row 0 = شنبه … row 6 = جمعه. */
export const weekRow = (day: string) => (new Date(fromDay(day)).getUTCDay() + 1) % 7;

export const WEEKDAY_LABELS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

/** Colour step of a day by its review count: 0 = none, 1–4 = darker. */
export function activityLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count < 10) return 1;
  if (count < 25) return 2;
  if (count < 50) return 3;
  return 4;
}

export const LEVEL_RANGES = ["بدون مرور", "۱ تا ۹", "۱۰ تا ۲۴", "۲۵ تا ۴۹", "۵۰ و بیشتر"];

export type HeatCell = { day: string; count: number; col: number; row: number; future: boolean };

/**
 * `weeks` columns of Saturday-first weeks, the last one holding `today` (days after today in
 * that week are `future`). Month labels sit on the column holding the 1st of each Jalali month.
 * Time runs left to right, like the app's other charts.
 */
export function buildHeatmap(activity: { date: string; count: number }[], today: string, weeks: number) {
  const counts = new Map(activity.map((a) => [a.date, a.count]));
  const start = fromDay(today) - (weekRow(today) + (weeks - 1) * 7) * DAY_MS;
  const cells: HeatCell[] = [];
  const months: { col: number; day: string }[] = [];
  for (let i = 0; i < weeks * 7; i++) {
    const day = toDay(start + i * DAY_MS);
    const col = Math.floor(i / 7);
    cells.push({ day, count: counts.get(day) ?? 0, col, row: i % 7, future: day > today });
    if (jalaliOf(day).day === 1 && day <= today) months.push({ col, day });
  }
  // The first, partial month gets a label too when there is room before the next one.
  if (!months.length || months[0].col >= 3) months.unshift({ col: 0, day: cells[0].day });
  return { cells, months };
}

/** Share of a total as a 0–1 fraction (0 for an empty total). */
export const share = (part: number, total: number) => (total > 0 ? Math.min(1, part / total) : 0);

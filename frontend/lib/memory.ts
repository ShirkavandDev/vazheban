/**
 * Memory Field helpers (F9, F10). Pure. The recall numbers come from the API; the only thing
 * done here is reading the library-sampled decay curve between its samples, so dots can glide
 * smoothly while the slider moves.
 */
import { formatNumber } from "./fa.ts";

export type FieldState = "due" | "learning" | "review" | "mastered";
export type CurvePoint = { x: number; r: number };

/** Legend order (also the colour order in globals.css). */
export const STATES: FieldState[] = ["learning", "review", "mastered", "due"];

export const STATE_LABEL: Record<FieldState, string> = {
  learning: "در حال یادگیری",
  review: "در مرور",
  mastered: "تثبیت‌شده",
  due: "وقت مرور",
};

export const DUE_LINE = 0.9; // desired retention: below this a card is due
export const MAX_OFFSET = 30; // slider: days ahead

/**
 * Recall at x = days since review / stability, read off the API's curve (sorted by x, first
 * sample x = 0). Between samples it interpolates in log x, since the samples are log-spaced.
 */
export function recallAt(curve: CurvePoint[], x: number): number {
  if (curve.length === 0) return 1;
  if (x <= 0) return curve[0].r;
  const hi = curve.findIndex((p) => p.x >= x);
  if (hi === -1) return curve[curve.length - 1].r;
  if (hi === 0) return curve[0].r;
  const a = curve[hi - 1];
  const b = curve[hi];
  const t = a.x > 0 ? Math.log(x / a.x) / Math.log(b.x / a.x) : x / b.x;
  return a.r + (b.r - a.r) * t;
}

/** Ebbinghaus 1885 savings, no review (PLAN §2.6). Time in days. */
export const EBBINGHAUS: { days: number; r: number }[] = [
  { days: 0, r: 1 },
  { days: 20 / 1440, r: 0.58 },
  { days: 1 / 24, r: 0.44 },
  { days: 9 / 24, r: 0.36 },
  { days: 1, r: 0.34 },
  { days: 2, r: 0.28 },
  { days: 6, r: 0.25 },
  { days: 31, r: 0.21 },
];

/** "امروز", "۷ روز بعد". */
export function offsetLabel(days: number): string {
  return days === 0 ? "امروز" : `${formatNumber(days)} روز بعد`;
}

/** "۳ روز"، "۲ ماه"؛ for the x axis (days since the last review). */
export function dayTickLabel(days: number): string {
  if (days === 0) return "۰";
  if (days < 30) return `${formatNumber(days)} روز`;
  if (days < 365) return `${formatNumber(Math.round(days / 30))} ماه`;
  return `${formatNumber(Math.round(days / 365))} سال`;
}

const TICKS = [0, 1, 3, 7, 14, 30, 60, 90, 180, 365, 730];

/** Right end of the x axis: room for the oldest card to slide 30 days further. */
export function axisMax(daysSince: number[]): number {
  const need = Math.max(0, ...daysSince) + MAX_OFFSET;
  return TICKS.find((t) => t >= need) ?? Math.ceil(need / 365) * 365;
}

export function axisTicks(max: number): number[] {
  return TICKS.filter((t) => t <= max);
}

/** Weakest first: lowest recall, then the most overdue, then alphabetical. */
export function weakestFirst<T extends { retrievability: number; due: string; lemma: string }>(
  points: readonly T[],
): T[] {
  return [...points].sort(
    (a, b) =>
      a.retrievability - b.retrievability ||
      Date.parse(a.due) - Date.parse(b.due) ||
      a.lemma.localeCompare(b.lemma),
  );
}

/** Index of the point nearest (px, py) within `radius` pixels, or -1. Linear: 500 dots is cheap. */
export function nearest(xs: Float64Array, ys: Float64Array, px: number, py: number, radius: number): number {
  let best = -1;
  let bestD = radius * radius;
  for (let i = 0; i < xs.length; i++) {
    const d = (xs[i] - px) ** 2 + (ys[i] - py) ** 2;
    if (d <= bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

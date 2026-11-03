"use client";

import { toFaDigits } from "@/lib/fa";

type Swatch = { token: string; use: string; against?: string };

const SWATCHES: Swatch[] = [
  { token: "paper", use: "زمینه‌ی صفحه" },
  { token: "surface", use: "کارت و فیلد" },
  { token: "ink", use: "متن اصلی", against: "paper" },
  { token: "ink-muted", use: "متن فرعی", against: "paper" },
  { token: "line", use: "خط و حاشیه" },
  { token: "tile", use: "اقدام اصلی، پیوند، فوکوس", against: "paper" },
  { token: "tile-soft", use: "زمینه‌ی انتخاب‌شده" },
  { token: "on-tile", use: "متن روی فیروزه‌ای", against: "tile" },
  { token: "saffron", use: "موعد مرور، نقطه‌ی مرور" },
  { token: "saffron-ink", use: "متن زعفرانی", against: "paper" },
  { token: "pomegranate", use: "خطا، «دوباره»", against: "paper" },
];

function parseRgb(css: string): [number, number, number] {
  const [r, g, b] = css.match(/[\d.]+/g)!.map(Number);
  return [r, g, b];
}

const toHex = (rgb: number[]) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;

function luminance(rgb: number[]) {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: number[], b: number[]) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Reads the resolved colours from the DOM, so hex values and WCAG contrast always reflect
 * globals.css and the panel's theme; nothing is duplicated here.
 */
function measure(row: HTMLElement | null) {
  if (!row) return;
  const color = (selector: string) => parseRgb(getComputedStyle(row.querySelector(selector)!).backgroundColor);
  const self = color("[data-chip]");
  row.querySelector("[data-hex]")!.textContent = toHex(self);
  const against = row.querySelector("[data-against]");
  if (against) {
    const ratio = contrast(self, color("[data-against]"));
    const verdict = ratio >= 4.5 ? "AA" : ratio >= 3 ? "AA متن درشت" : "ناکافی";
    row.querySelector("[data-ratio]")!.textContent = `${toFaDigits(ratio.toFixed(1))}:۱ ${verdict}`;
  }
}

export function Swatches() {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {SWATCHES.map(({ token, use, against }) => (
        <li key={token} ref={measure} className="flex items-center gap-3">
          <span
            data-chip
            className="size-12 shrink-0 rounded-control border border-line"
            style={{ background: `var(--${token})` }}
          />
          {against && <span data-against hidden style={{ background: `var(--${against})` }} />}
          <span className="flex min-w-0 flex-col text-caption">
            <span className="font-medium text-ink">
              <bdi dir="ltr">{token}</bdi> <bdi dir="ltr" data-hex className="text-ink-muted" />
            </span>
            <span className="text-ink-muted">{use}</span>
            {against && <span data-ratio className="text-ink-muted" />}
          </span>
        </li>
      ))}
    </ul>
  );
}

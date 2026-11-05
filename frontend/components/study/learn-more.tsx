"use client";

import { formatNumber } from "@/lib/fa";

const CHOICES = [1, 5, 10] as const;

/**
 * Asked when today's new words are done: the daily goal is a floor, not a ceiling. Each extra
 * word joins the reviews like any other, so the note says what the choice costs later.
 */
export function LearnMore({
  goal,
  goalMet,
  onMore,
}: {
  goal: number;
  goalMet: boolean;
  onMore: (count: number) => void;
}) {
  return (
    <section
      aria-labelledby="learn-more-heading"
      className="flex flex-col gap-4 rounded-card border border-tile/40 bg-tile-soft/60 p-5 md:p-6"
    >
      <div>
        <h2 id="learn-more-heading" className="text-lead font-semibold">
          می‌خواهید واژه‌ی بیشتری یاد بگیرید؟
        </h2>
        <p className="mt-1 max-w-[60ch] text-ink-muted">
          {goalMet
            ? `هدف امروز (${formatNumber(goal)} واژه‌ی نو) انجام شد. اگر هنوز حوصله دارید، چند واژه‌ی دیگر هم بیاورید.`
            : "چند واژه‌ی نوِ دیگر هم آماده است."}{" "}
          هر واژه‌ی تازه از فردا به مرورها اضافه می‌شود.
        </p>
      </div>
      <div role="group" aria-label="چند واژه‌ی دیگر؟" className="flex flex-wrap gap-2">
        {CHOICES.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onMore(n)}
            className={`min-h-11 rounded-control border px-4 font-medium transition-[background-color,border-color,transform] duration-(--dur-press) ease-standard active:scale-[.98] ${
              n === 1
                ? "border-tile bg-tile text-on-tile hover:bg-[color-mix(in_oklab,var(--tile)_86%,var(--ink))]"
                : "border-line bg-surface text-ink hover:border-tile"
            }`}
          >
            {n === 1 ? "یک واژه‌ی دیگر" : `${formatNumber(n)} واژه‌ی دیگر`}
          </button>
        ))}
      </div>
    </section>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { formatNumber } from "@/lib/fa";
import { RATINGS, type Rating } from "@/lib/study";
import type { Queue } from "@/lib/study-api";

import { Button, buttonClass } from "../button";
import { LearnMore } from "./learn-more";

export type Tally = {
  ratings: Record<Rating, number>;
  newWords: number;
  repeats: number; // re-queued cards seen again
  mastered: number; // newly mastered this session (D4)
};

const bar: Record<Rating, string> = { 1: "bg-pomegranate", 2: "bg-ink-muted", 3: "bg-tile", 4: "bg-saffron" };

/** End of a session: what was done, calmly, and an offer to learn more. No confetti. */
export function SessionSummary({
  tally,
  queue,
  onRestart,
  onMore,
}: {
  tally: Tally;
  queue: Queue;
  onRestart: () => void;
  onMore: (count: number) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const total = RATINGS.reduce((sum, r) => sum + tally.ratings[r.value], 0);
  const goalMet = queue.new_today + tally.newWords >= queue.daily_goal;

  return (
    <section className="flex flex-col gap-6 py-4">
      <div>
        <h1 ref={heading} tabIndex={-1} className="text-h2 font-semibold outline-none">
          مرور امروز تمام شد
        </h1>
        <p className="mt-2 max-w-[60ch] text-ink-muted">
          هر کارت درست وقتی برمی‌گردد که نزدیک فراموش شدن است. فردا سر بزنید.
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="پاسخ" value={total} />
        <Stat label="واژه‌ی نو" value={tally.newWords} />
        <Stat label="تکرار در همین جلسه" value={tally.repeats} />
        <Stat label="تازه تثبیت‌شده" value={tally.mastered} />
      </dl>

      {total > 0 && (
        <figure className="flex flex-col gap-2">
          <figcaption className="text-caption text-ink-muted">پاسخ‌های شما</figcaption>
          <div className="flex h-2 overflow-hidden rounded-full bg-line/60" aria-hidden="true">
            {RATINGS.map(({ value }) => (
              <div key={value} className={bar[value]} style={{ width: `${(tally.ratings[value] / total) * 100}%` }} />
            ))}
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-1">
            {RATINGS.map(({ value, label }) => (
              <li key={value} className="flex items-center gap-2">
                <span className={`size-2.5 rounded-full ${bar[value]}`} aria-hidden="true" />
                {label}: {formatNumber(tally.ratings[value])}
              </li>
            ))}
          </ul>
        </figure>
      )}

      {queue.more_available && <LearnMore goal={queue.daily_goal} goalMet={goalMet} onMore={onMore} />}

      <div className="flex flex-wrap gap-3">
        <Link href="/dashboard" className={buttonClass(queue.more_available ? "secondary" : "primary", "lg")}>
          برگشت به امروز
        </Link>
        <Link href="/exam" className={buttonClass("ghost", "lg")}>
          آزمون بدهید
        </Link>
        <Button variant="ghost" size="lg" onClick={onRestart}>
          کارت تازه‌ای مانده؟
        </Button>
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-card border border-line bg-surface px-4 py-3">
      <dt className="text-caption text-ink-muted">{label}</dt>
      <dd className="text-h3 font-semibold">{formatNumber(value)}</dd>
    </div>
  );
}

"use client";

import { useState } from "react";

import type { Schemas } from "@/lib/api/client";
import { share } from "@/lib/dashboard";
import { formatNumber } from "@/lib/fa";

type Bank = Schemas["BankProgress"];
type Lesson = Schemas["LessonProgress"];

const STARTED = "color-mix(in oklab, var(--tile) 35%, var(--surface))";
const unit = (slug: string) => (slug === "ngsl" ? "سطح" : "درس");

/** F11: per bank, one column per lesson (504) or level (NGSL), filled by learned / started words. */
export function BankProgress({ banks }: { banks: Bank[] }) {
  return (
    <div className="flex flex-col gap-6">
      {banks.map((bank) => (
        <BankRow key={bank.slug} bank={bank} />
      ))}
      <ul className="flex flex-wrap gap-x-4 text-caption text-ink-muted" aria-label="راهنمای رنگ‌ها">
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-tile" />
          آموخته
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-sm" style={{ background: STARTED }} />
          در حال یادگیری
        </li>
      </ul>
    </div>
  );
}

function BankRow({ bank }: { bank: Bank }) {
  const [hover, setHover] = useState<Lesson | null>(null);
  const describe = (l: Lesson) =>
    `${unit(bank.slug)} ${formatNumber(l.lesson ?? 0)}: ${formatNumber(l.learned)} از ${formatNumber(l.total)} آموخته`;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="font-medium">{bank.title_fa}</h3>
        <p className="text-caption text-ink-muted" aria-live="polite">
          {hover
            ? describe(hover)
            : `${formatNumber(bank.learned)} از ${formatNumber(bank.total)} آموخته، ${formatNumber(bank.mastered)} تثبیت‌شده`}
        </p>
      </div>
      <div
        role="img"
        aria-label={`${bank.title_fa}: ${formatNumber(bank.learned)} از ${formatNumber(bank.total)} واژه آموخته، ${formatNumber(bank.started)} شروع‌شده.`}
        className="flex h-6 gap-0.5"
        onPointerLeave={() => setHover(null)}
      >
        {bank.lessons.map((l) => (
          <div
            key={l.lesson}
            onPointerEnter={() => setHover(l)}
            className="relative flex-1 overflow-hidden rounded-[3px] bg-line/60"
          >
            <div
              className="absolute inset-x-0 bottom-0"
              style={{ height: `${share(l.started, l.total) * 100}%`, background: STARTED }}
            />
            <div className="absolute inset-x-0 bottom-0 bg-tile" style={{ height: `${share(l.learned, l.total) * 100}%` }} />
          </div>
        ))}
      </div>
      <p className="flex justify-between text-caption text-ink-muted" aria-hidden="true">
        <span>
          {unit(bank.slug)} {formatNumber(bank.lessons[0]?.lesson ?? 1)}
        </span>
        <span>
          {unit(bank.slug)} {formatNumber(bank.lessons.at(-1)?.lesson ?? 1)}
        </span>
      </p>
    </div>
  );
}

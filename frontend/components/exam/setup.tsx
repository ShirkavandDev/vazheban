"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { errorMessage } from "@/lib/api/errors";
import { MODE_LABEL, MODES, SCOPE_LABEL, SCOPES, SIZES, type ExamMode, type ExamScope } from "@/lib/exam";
import { useCreateExam, useExams, type Exam, type ExamsOverview } from "@/lib/exam-api";
import { formatJalali, formatNumber, formatPercent } from "@/lib/fa";

import { Button, buttonClass } from "../button";
import { ErrorBox } from "../placement/stage";

const option =
  "flex min-h-11 cursor-pointer flex-col justify-center rounded-control border-2 border-line bg-surface px-4 py-2 " +
  "transition-colors duration-(--dur-press) hover:border-ink-muted has-checked:border-tile has-checked:bg-tile-soft " +
  "has-focus-visible:outline-2 has-focus-visible:outline-tile has-disabled:cursor-not-allowed has-disabled:opacity-50";

/** What to be asked: which words, which kind of question, how many. Defaults start in one tap. */
export function ExamSetup({ onStart }: { onStart: (exam: Exam) => void }) {
  const overview = useExams();
  const create = useCreateExam();
  const [scope, setScope] = useState<ExamScope>("all");
  const [mode, setMode] = useState<ExamMode>("mixed");
  const [size, setSize] = useState<number>(10);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const o = overview.data;

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 ref={heading} tabIndex={-1} className="text-h2 font-semibold outline-none">
          آزمون
        </h1>
        <p className="mt-1 max-w-[60ch] text-ink-muted">
          خودتان را با واژه‌هایی که یاد گرفته‌اید محک بزنید. هر پاسخ همان لحظه بررسی می‌شود و در پایان می‌توانید
          واژه‌های غلط را به مرور امروز بیاورید.
        </p>
      </div>

      {overview.isError ? (
        <p className="text-ink-muted">
          اطلاعات آزمون بارگذاری نشد.{" "}
          <button type="button" onClick={() => void overview.refetch()} className="min-h-11 text-tile underline">
            دوباره
          </button>
        </p>
      ) : !o ? (
        <div className="h-96 rounded-card border border-line bg-surface" aria-busy="true" aria-label="در حال بارگذاری" />
      ) : o.eligible < o.min_words ? (
        <NotYet overview={o} />
      ) : (
        <form
          className="flex flex-col gap-6"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate({ scope, mode, size }, { onSuccess: onStart });
          }}
        >
          <Group legend="از کدام واژه‌ها؟">
            <div className="grid gap-2 sm:grid-cols-3">
              {SCOPES.map((s) => {
                const disabled = s.id === "recent" && o.recent < o.min_words;
                return (
                  <label key={s.id} className={option}>
                    <input
                      type="radio"
                      name="scope"
                      className="sr-only"
                      checked={scope === s.id}
                      disabled={disabled}
                      onChange={() => setScope(s.id)}
                    />
                    <span className="font-medium">{s.label}</span>
                    <span className="text-caption text-ink-muted">
                      {s.id === "all"
                        ? `${formatNumber(o.eligible)} واژه`
                        : s.id === "recent"
                          ? disabled
                            ? "هنوز واژه‌ی تازه‌ی کافی نیست"
                            : `${formatNumber(o.recent)} واژه در هفت روز اخیر`
                          : s.hint}
                    </span>
                  </label>
                );
              })}
            </div>
          </Group>

          <Group legend="چه نوع پرسشی؟">
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
              {MODES.map((m) => (
                <label key={m.id} className={option}>
                  <input type="radio" name="mode" className="sr-only" checked={mode === m.id} onChange={() => setMode(m.id)} />
                  <span className="font-medium">{m.label}</span>
                  <span className="text-caption text-ink-muted">{m.hint}</span>
                </label>
              ))}
            </div>
          </Group>

          <Group legend="چند پرسش؟">
            <div className="flex flex-wrap gap-2">
              {SIZES.map((n) => (
                <label key={n} className={`${option} min-w-20 items-center`}>
                  <input type="radio" name="size" className="sr-only" checked={size === n} onChange={() => setSize(n)} />
                  <span className="font-semibold">{formatNumber(n)}</span>
                </label>
              ))}
            </div>
            {size > o.eligible && (
              <p className="text-caption text-ink-muted">
                فعلاً {formatNumber(o.eligible)} واژه دارید؛ آزمون همان {formatNumber(o.eligible)} پرسش می‌شود.
              </p>
            )}
          </Group>

          {create.isError && <ErrorBox>{errorMessage(create.error)}</ErrorBox>}
          <Button type="submit" size="lg" loading={create.isPending} className="self-start">
            شروع آزمون
          </Button>
        </form>
      )}

      {o && o.history.length > 0 && <History overview={o} />}
    </section>
  );
}

function Group({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 text-lead font-semibold">{legend}</legend>
      {children}
    </fieldset>
  );
}

function NotYet({ overview }: { overview: ExamsOverview }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-card border border-line bg-surface p-6">
      <p className="max-w-[60ch] text-ink-muted">
        برای آزمون دست‌کم {formatNumber(overview.min_words)} واژه‌ی مرورشده لازم است
        {overview.eligible > 0 && ` (الان ${formatNumber(overview.eligible)} واژه دارید)`}. چند واژه‌ی نو یاد بگیرید و
        برگردید.
      </p>
      <Link href="/study" className={buttonClass("primary", "md")}>
        رفتن به مرور
      </Link>
    </div>
  );
}

function History({ overview }: { overview: ExamsOverview }) {
  return (
    <section aria-labelledby="exam-history" className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id="exam-history" className="text-lead font-semibold">
          آزمون‌های اخیر
        </h2>
        {overview.best_streak >= 3 && (
          <p className="text-caption text-ink-muted">بهترین رکورد: {formatNumber(overview.best_streak)} پاسخ درست پیاپی</p>
        )}
      </div>
      <ul className="flex flex-col divide-y divide-line">
        {overview.history.map((e) => {
          const share = e.total ? e.correct / e.total : 0;
          return (
            <li key={e.id} className="flex items-center gap-3 py-2.5">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-medium">
                  {MODE_LABEL[e.mode]} · {SCOPE_LABEL[e.scope] ?? e.scope}
                </span>
                <span className="text-caption text-ink-muted">{formatJalali(e.finished_at, { day: "numeric", month: "long" })}</span>
              </span>
              <span className="h-1.5 w-20 overflow-hidden rounded-full bg-line/70" aria-hidden="true">
                <span className="block h-full rounded-full bg-tile" style={{ width: `${share * 100}%` }} />
              </span>
              <span className="w-24 text-end text-caption tabular-nums">
                {formatNumber(e.correct)} از {formatNumber(e.total)}
                <span className="text-ink-muted"> · {formatPercent(share)}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

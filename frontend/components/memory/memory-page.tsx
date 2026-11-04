"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { formatNumber, formatPercent } from "@/lib/fa";
import { MAX_OFFSET, offsetLabel, STATE_LABEL, STATES, weakestFirst, type FieldState } from "@/lib/memory";
import { useFieldAhead, useMemoryField, type FieldPoint } from "@/lib/memory-api";

import { buttonClass } from "../button";
import { CardDrawer } from "./card-drawer";
import { FieldChart } from "./field-chart";

const PRESETS = [0, 7, 30];
const LIST_STEP = 12;

/** /memory (F9): the field, a "days ahead" slider, the Ebbinghaus toggle and the weakest words. */
export function MemoryPage() {
  const field = useMemoryField();
  const [days, setDays] = useState(0); // slider value
  const [fetchDays, setFetchDays] = useState(0); // settles 150 ms after the slider stops
  const [ebbinghaus, setEbbinghaus] = useState(false);
  const [selected, setSelected] = useState<FieldPoint | null>(null);

  const ahead = useFieldAhead(field.data?.at, fetchDays);

  useEffect(() => {
    const timer = setTimeout(() => setFetchDays(days), 150);
    return () => clearTimeout(timer);
  }, [days]);

  const points = useMemo(() => field.data?.points ?? [], [field.data]);
  const aheadById = useMemo(() => {
    const source = fetchDays > 0 ? ahead.data?.points : undefined;
    return new Map((source ?? points).map((p) => [p.card_id, p]));
  }, [ahead.data, fetchDays, points]);
  const at = useCallback((p: FieldPoint) => aheadById.get(p.card_id) ?? p, [aheadById]);
  const current = useMemo(() => points.map(at), [points, at]);
  const select = useCallback(
    (p: FieldPoint) => setSelected(points.find((q) => q.card_id === p.card_id) ?? p),
    [points],
  );

  if (field.isPending) return <Shell><div className="h-[28rem] rounded-card border border-line bg-surface" aria-busy="true" aria-label="در حال بارگذاری" /></Shell>;
  if (field.isError)
    return (
      <Shell>
        <p className="rounded-card border border-line bg-surface p-6 text-ink-muted">
          میدان حافظه بارگذاری نشد.{" "}
          <button type="button" onClick={() => void field.refetch()} className="min-h-11 text-tile underline">
            دوباره
          </button>
        </p>
      </Shell>
    );
  if (points.length === 0)
    return (
      <Shell>
        <div className="flex flex-col items-start gap-4 rounded-card border border-line bg-surface p-6">
          <p className="max-w-[60ch] text-ink-muted">
            هنوز واژه‌ای مرور نکرده‌اید. بعد از اولین جلسه، هر واژه اینجا یک نقطه روی منحنی فراموشی خودش می‌شود.
          </p>
          <Link href="/study" className={buttonClass()}>
            شروع مرور
          </Link>
        </div>
      </Shell>
    );

  const counts = Object.fromEntries(STATES.map((s) => [s, current.filter((p) => p.state === s).length])) as Record<FieldState, number>;
  const loadingAhead = fetchDays !== days || (fetchDays > 0 && ahead.isPlaceholderData);

  return (
    <Shell>
      <div className="flex flex-col gap-6">
        <div className="flex min-w-0 flex-col gap-4 rounded-card border border-line bg-surface p-4 md:p-6">
          <div className="flex flex-col gap-1">
            <label htmlFor="mf-days" className="text-caption text-ink-muted">
              نگاه به آینده، بدون مرور: <span className="font-medium text-ink">{offsetLabel(days)}</span>
            </label>
            {/* Time runs left → right on the chart, so the slider does too. */}
            <input
              id="mf-days"
              type="range"
              dir="ltr"
              min={0}
              max={MAX_OFFSET}
              step={1}
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              aria-valuetext={offsetLabel(days)}
              className="h-11 w-full accent-tile"
            />
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <div className="flex gap-2">
                {PRESETS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDays(d)}
                    aria-pressed={days === d}
                    className="min-h-11 rounded-control border whitespace-nowrap border-line px-3 text-caption text-ink-muted transition-colors duration-(--dur-press) hover:border-tile aria-pressed:border-tile aria-pressed:bg-tile-soft aria-pressed:text-ink"
                  >
                    {offsetLabel(d)}
                  </button>
                ))}
              </div>
              <label className="flex min-h-11 cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                role="switch"
                checked={ebbinghaus}
                onChange={(e) => setEbbinghaus(e.target.checked)}
                className="size-5 accent-tile"
              />
              منحنی ابینگهاوس
              </label>
            </div>
          </div>

          <p className="text-caption text-ink-muted" aria-live="polite">
            {days === 0
              ? `${formatNumber(counts.due)} واژه همین حالا وقت مرور دارد.`
              : `${offsetLabel(days)}، بدون مرور: ${formatNumber(counts.due)} واژه از ${formatNumber(points.length)} زیر ۹۰٪ است.`}
            {loadingAhead && <span className="sr-only"> در حال به‌روزرسانی…</span>}
          </p>

          <FieldChart
            points={points}
            curve={field.data.curve}
            at={at}
            offset={days}
            ebbinghaus={ebbinghaus}
            selectedId={selected?.card_id}
            onSelect={setSelected}
          />
          <p className="-mt-2 text-center text-caption text-ink-muted">افقی: روزهای گذشته از آخرین مرور · عمودی: احتمال به‌یادآوردن</p>

          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-caption" aria-label="راهنمای رنگ‌ها">
            {STATES.map((s) => (
              <li key={s} className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`size-3 rounded-full ${s === "due" ? "ring-[1.5px] ring-ink" : ""}`}
                  style={{ background: `var(--mf-${s})` }}
                />
                {STATE_LABEL[s]} <span className="text-ink-muted">{formatNumber(counts[s])}</span>
              </li>
            ))}
          </ul>

          {ebbinghaus && (
            <p className="text-caption text-ink-muted">
              خط‌چین، آزمایش ابینگهاوس (۱۸۸۵) است: بدون مرور، پس از یک روز فقط حدود یک‌سوم در یاد ماند؛ مرور به‌موقع نقطه‌های شما را بالای ۹۰٪ نگه می‌دارد.
            </p>
          )}
        </div>

        <WeakestList points={current} onSelect={select} />
      </div>

      <CardDrawer key={selected?.card_id} point={selected} onClose={() => setSelected(null)} />
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-h2 font-semibold">میدان حافظه</h1>
        <p className="max-w-[65ch] text-ink-muted">
          هر نقطه یک واژه است، روی منحنی فراموشی خودش. هرچه پایین‌تر، به مرور نزدیک‌تر.
        </p>
      </header>
      {children}
    </section>
  );
}

function WeakestList({ points, onSelect }: { points: FieldPoint[]; onSelect: (p: FieldPoint) => void }) {
  const [limit, setLimit] = useState(LIST_STEP);
  const sorted = useMemo(() => weakestFirst(points), [points]);
  return (
    <aside className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4 md:p-5">
      <h2 className="text-lead font-medium">ضعیف‌ترین‌ها اول</h2>
      <ol className="grid md:grid-cols-2 md:gap-x-6">
        {sorted.slice(0, limit).map((p) => (
          <li key={p.card_id}>
            <button
              type="button"
              onClick={() => onSelect(p)}
              className="flex min-h-11 w-full items-center gap-3 rounded-control px-2 text-start transition-colors duration-(--dur-press) hover:bg-tile-soft"
            >
              <span
                aria-hidden="true"
                className={`size-2.5 shrink-0 rounded-full ${p.state === "due" ? "ring-[1.5px] ring-ink" : ""}`}
                style={{ background: `var(--mf-${p.state})` }}
              />
              <bdi lang="en" className="min-w-0 flex-1 truncate font-en text-body text-ink">
                {p.lemma}
              </bdi>
              <span className="w-24 shrink-0 text-caption text-ink-muted">{STATE_LABEL[p.state]}</span>
              <span className="w-10 shrink-0 text-end text-caption font-medium tabular-nums">{formatPercent(p.retrievability)}</span>
            </button>
          </li>
        ))}
      </ol>
      {sorted.length > limit && (
        <button type="button" onClick={() => setLimit((l) => l + LIST_STEP * 4)} className={buttonClass("ghost", "md", "self-start")}>
          نمایش بیشتر ({formatNumber(sorted.length - limit)})
        </button>
      )}
    </aside>
  );
}

"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import Link from "next/link";
import { useDeferredValue, useId, useMemo, useState } from "react";

import { formatNumber, formatPercent, normalisePersianInput } from "@/lib/fa";
import { STATE_LABEL } from "@/lib/memory";
import { countByFilter, dueLabel, FILTERS, selectWords, SORTS, type WordFilter, type WordSort } from "@/lib/words";
import type { MyWord } from "@/lib/words-api";

import { buttonClass } from "../button";
import { inputClass } from "../field";
import { SearchIcon } from "../icons";
import type { DrawerCard } from "../memory/card-drawer";

const PAGE = 60; // rows rendered at a time; placement can add thousands of words

export const toDrawer = (w: MyWord): DrawerCard => ({
  word_id: w.word_id,
  lemma: w.lemma,
  card_id: w.card_id,
  state: w.state,
  retrievability: w.retrievability,
  due: w.due,
  stability: w.stability,
});

/** «واژه‌های من»: every card, filtered by status, searched in English or Persian, sorted. */
export function MyWords({ query, onOpen }: { query: UseQueryResult<MyWord[]>; onOpen: (card: DrawerCard) => void }) {
  const [filter, setFilter] = useState<WordFilter>("all");
  const [sort, setSort] = useState<WordSort>("recent");
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(PAGE);
  const deferredSearch = useDeferredValue(search);
  const ids = useId();

  const words = query.data;
  const counts = useMemo(() => countByFilter(words ?? []), [words]);
  const rows = useMemo(
    () => selectWords(words ?? [], { filter, query: deferredSearch, sort }),
    [words, filter, deferredSearch, sort],
  );

  if (query.isError) {
    return (
      <p className="text-ink-muted">
        فهرست واژه‌ها بارگذاری نشد.{" "}
        <button type="button" onClick={() => void query.refetch()} className="min-h-11 text-tile underline">
          دوباره
        </button>
      </p>
    );
  }
  if (!words) return <div className="h-72 rounded-card border border-line bg-surface" aria-busy="true" aria-label="در حال بارگذاری" />;

  if (words.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-card border border-line bg-surface p-6">
        <p className="max-w-[60ch] text-ink-muted">
          هر واژه‌ای که در مرور ببینید، یا در آزمون تعیین سطح بشناسید، اینجا می‌آید؛ با وضعیتش، درصد یادآوری و
          زمان مرور بعدی.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/study" className={buttonClass("primary", "md")}>
            اولین واژه‌ها را یاد بگیرید
          </Link>
          <Link href="/placement" className={buttonClass("secondary", "md")}>
            آزمون تعیین سطح
          </Link>
        </div>
      </div>
    );
  }

  const reset = () => setShown(PAGE);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <label htmlFor={`${ids}-q`} className="sr-only">
            جست‌وجو در واژه‌ها
          </label>
          <SearchIcon className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            id={`${ids}-q`}
            type="search"
            dir="auto"
            autoComplete="off"
            spellCheck={false}
            placeholder="جست‌وجو: واژه‌ی انگلیسی یا معنی فارسی"
            value={search}
            onChange={(e) => {
              setSearch(normalisePersianInput(e.target.value));
              reset();
            }}
            className={`${inputClass} ps-11`}
          />
        </div>
        <label className="flex items-center gap-2 text-ink-muted">
          <span className="shrink-0 text-caption">ترتیب</span>
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as WordSort);
              reset();
            }}
            className={`${inputClass} min-w-40 pe-8`}
          >
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div role="radiogroup" aria-label="وضعیت" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
        {FILTERS.filter((f) => f.id === "all" || counts[f.id] > 0).map((f) => (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={filter === f.id}
            onClick={() => {
              setFilter(f.id);
              reset();
            }}
            className="flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-4 text-ink-muted transition-colors duration-(--dur-press) hover:border-ink-muted aria-checked:border-tile aria-checked:bg-tile-soft aria-checked:text-ink"
          >
            {f.label}
            <span className="text-caption tabular-nums">{formatNumber(counts[f.id])}</span>
          </button>
        ))}
      </div>

      <p className="sr-only" aria-live="polite">
        {formatNumber(rows.length)} واژه
      </p>

      {rows.length === 0 ? (
        <p className="rounded-card border border-dashed border-line px-4 py-8 text-center text-ink-muted">
          واژه‌ای با این جست‌وجو پیدا نشد.
        </p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
          {rows.slice(0, shown).map((w) => (
            <li key={w.card_id}>
              <WordRow word={w} onOpen={() => onOpen(toDrawer(w))} />
            </li>
          ))}
        </ul>
      )}

      {rows.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + PAGE)} className={buttonClass("secondary", "md", "self-center")}>
          نمایش بیشتر ({formatNumber(rows.length - shown)} مانده)
        </button>
      )}
    </div>
  );
}

function WordRow({ word, onOpen }: { word: MyWord; onOpen: () => void }) {
  const recall = word.retrievability;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-start transition-colors duration-(--dur-press) hover:bg-tile-soft/50"
    >
      <span
        aria-hidden="true"
        className="size-2.5 shrink-0 rounded-full"
        style={{ background: `var(--mf-${word.state})` }}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <bdi lang="en" className="font-en text-lead text-ink">
            {word.lemma}
          </bdi>
          {word.known_from_placement && <span className="text-caption text-ink-muted">از آزمون سطح</span>}
        </span>
        <span className="truncate text-caption text-ink-muted">{word.fa_meanings.join("، ")}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className="text-caption text-ink-muted">
          <span className="sr-only">{STATE_LABEL[word.state]}، مرور بعدی: </span>
          {dueLabel(word)}
        </span>
        {recall !== null && (
          <span className="flex items-center gap-1.5" title="احتمال یادآوری امروز">
            <span className="h-1.5 w-12 overflow-hidden rounded-full bg-line/70" aria-hidden="true">
              <span
                className="block h-full rounded-full"
                style={{ width: `${recall * 100}%`, background: `var(--mf-${word.state})` }}
              />
            </span>
            <span className="w-9 text-end text-caption text-ink-muted tabular-nums">
              <span className="sr-only">یادآوری </span>
              {formatPercent(recall)}
            </span>
          </span>
        )}
      </span>
    </button>
  );
}

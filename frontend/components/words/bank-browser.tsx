"use client";

import { useId, useMemo, useState } from "react";

import { useMe, useUpdateMe } from "@/lib/auth";
import { formatNumber } from "@/lib/fa";
import { STATE_LABEL } from "@/lib/memory";
import { useBanks } from "@/lib/study-api";
import { useBankWords, type MyWord } from "@/lib/words-api";

import { Button } from "../button";
import { inputClass } from "../field";
import { ChevronIcon } from "../icons";
import type { DrawerCard } from "../memory/card-drawer";
import { toDrawer } from "./my-words";

type Slug = "504" | "ngsl";

const unit = (slug: string) => (slug === "ngsl" ? "سطح" : "درس");

/** «بانک‌های واژه»: one lesson (504) or level (NGSL) at a time, each word with its status. */
export function BankBrowser({ mine, onOpen }: { mine: MyWord[] | undefined; onOpen: (card: DrawerCard) => void }) {
  const banks = useBanks();
  const { data: me } = useMe();
  const update = useUpdateMe();
  const ids = useId();

  const startBank: Slug = me?.study_bank === "ngsl" ? "ngsl" : "504";
  const [slug, setSlug] = useState<Slug | null>(null);
  const [lessonChoice, setLesson] = useState<number | null>(null);
  const bankSlug = slug ?? startBank;
  const bank = banks.data?.find((b) => b.slug === bankSlug);
  const lessons = (bank?.lessons ?? []).map((l) => l.lesson ?? 1);
  const lesson = lessonChoice ?? (me?.study_bank === bankSlug && me.study_lesson ? me.study_lesson : lessons[0] ?? 1);
  const words = useBankWords(bankSlug, lesson);

  const byWord = useMemo(() => new Map((mine ?? []).map((w) => [w.word_id, w])), [mine]);
  const started = (words.data ?? []).filter((w) => byWord.has(w.id)).length;
  const index = lessons.indexOf(lesson);
  const isSource = me?.study_bank === bankSlug && (me.study_lesson ?? 1) === lesson;

  function pickBank(next: Slug) {
    setSlug(next);
    setLesson(me?.study_bank === next && me.study_lesson ? me.study_lesson : 1);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div role="radiogroup" aria-label="بانک واژه" className="flex rounded-control border border-line bg-surface p-1">
          {(["504", "ngsl"] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={bankSlug === s}
              onClick={() => pickBank(s)}
              className="min-h-10 rounded-[6px] px-4 text-ink-muted transition-colors duration-(--dur-press) aria-checked:bg-tile-soft aria-checked:font-medium aria-checked:text-ink"
            >
              {s === "504" ? "۵۰۴ واژه" : <bdi>NGSL</bdi>}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={`${unit(bankSlug)} قبلی`}
            disabled={index <= 0}
            onClick={() => setLesson(lessons[index - 1])}
            className="flex size-11 items-center justify-center rounded-full text-ink-muted hover:bg-tile-soft hover:text-ink disabled:opacity-40"
          >
            <ChevronIcon className="rotate-180" />
          </button>
          <label htmlFor={`${ids}-lesson`} className="sr-only">
            {unit(bankSlug)}
          </label>
          <select
            id={`${ids}-lesson`}
            value={lesson}
            onChange={(e) => setLesson(Number(e.target.value))}
            className={`${inputClass} min-h-11 w-32`}
          >
            {lessons.map((l) => (
              <option key={l} value={l}>
                {unit(bankSlug)} {formatNumber(l)}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label={`${unit(bankSlug)} بعدی`}
            disabled={index < 0 || index >= lessons.length - 1}
            onClick={() => setLesson(lessons[index + 1])}
            className="flex size-11 items-center justify-center rounded-full text-ink-muted hover:bg-tile-soft hover:text-ink disabled:opacity-40"
          >
            <ChevronIcon />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface px-4 py-3">
        <p className="text-ink-muted" aria-live="polite">
          {words.data
            ? `${unit(bankSlug)} ${formatNumber(lesson)}: ${formatNumber(started)} از ${formatNumber(words.data.length)} واژه شروع‌شده`
            : " "}
        </p>
        {me &&
          (isSource ? (
            <p className="text-caption text-tile">واژه‌های نوِ شما از همین‌جا می‌آیند.</p>
          ) : (
            <Button
              variant="secondary"
              loading={update.isPending}
              onClick={() => update.mutate({ study_bank: bankSlug, study_lesson: lesson })}
            >
              یادگیری از این {unit(bankSlug)}
            </Button>
          ))}
      </div>
      {update.isError && <p className="text-caption text-pomegranate">ذخیره نشد. دوباره امتحان کنید.</p>}

      {words.isError ? (
        <p className="text-ink-muted">
          واژه‌های این {unit(bankSlug)} بارگذاری نشد.{" "}
          <button type="button" onClick={() => void words.refetch()} className="min-h-11 text-tile underline">
            دوباره
          </button>
        </p>
      ) : !words.data ? (
        <div className="h-72 rounded-card border border-line bg-surface" aria-busy="true" aria-label="در حال بارگذاری" />
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {words.data.map((w) => {
            const card = byWord.get(w.id);
            return (
              <li key={w.id}>
                <button
                  type="button"
                  onClick={() =>
                    onOpen(
                      card
                        ? toDrawer(card)
                        : { word_id: w.id, lemma: w.lemma, card_id: null, state: null, retrievability: null, due: null, stability: null },
                    )
                  }
                  className="flex min-h-16 w-full items-center gap-3 rounded-control border border-line bg-surface px-4 py-2 text-start transition-colors duration-(--dur-press) hover:border-tile"
                >
                  <span
                    aria-hidden="true"
                    className={`size-2.5 shrink-0 rounded-full ${card ? "" : "border border-ink-muted/60"}`}
                    style={card ? { background: `var(--mf-${card.state})` } : undefined}
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <bdi lang="en" className="font-en text-lead text-ink">
                      {w.lemma}
                    </bdi>
                    <span className="truncate text-caption text-ink-muted">{w.fa_meanings.slice(0, 2).join("، ")}</span>
                  </span>
                  <span className="shrink-0 text-caption text-ink-muted">{card ? STATE_LABEL[card.state] : "نو"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

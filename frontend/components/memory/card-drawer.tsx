"use client";

import { useEffect, useRef } from "react";

import { formatJalali, formatNumber, formatPercent } from "@/lib/fa";
import { STATE_LABEL } from "@/lib/memory";
import { useWord, type FieldPoint } from "@/lib/memory-api";

import { CardBack } from "../study/study-card";

/**
 * A studied card, opened from the Memory Field: today's numbers, then the card back on its
 * «حافظه‌ی من» tab. A modal <dialog> (focus trap, Escape, inert page for free): a bottom sheet
 * on phones, a panel at the inline end on wider screens.
 */
export function CardDrawer({ point, onClose }: { point: FieldPoint | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const word = useWord(point?.word_id);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (point && !el.open) el.showModal();
    if (!point && el.open) el.close();
  }, [point]);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && dialog.current?.close()} // backdrop
      aria-label={point ? `کارت ${point.lemma}` : undefined}
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[88dvh] w-full max-w-none overflow-y-auto rounded-t-card border border-line bg-surface p-0 text-ink shadow-card transition-[translate,opacity] duration-(--dur-ui) ease-standard backdrop:bg-ink/30 starting:translate-y-8 starting:opacity-0 md:start-auto md:end-0 md:top-0 md:h-dvh md:max-h-none md:w-[30rem] md:rounded-none md:border-y-0 md:border-e-0 md:starting:translate-y-0"
    >
      {point && (
        <div className="flex flex-col gap-5 p-5 md:p-7">
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-caption text-ink-muted">
              <span
                aria-hidden="true"
                className="size-3 rounded-full"
                style={{ background: `var(--mf-${point.state})` }}
              />
              {STATE_LABEL[point.state]}
            </span>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="min-h-11 rounded-control px-3 text-tile hover:bg-tile-soft"
            >
              بستن
            </button>
          </div>

          <dl className="grid grid-cols-3 gap-3 rounded-control border border-line p-3 text-center">
            <Stat label="یادآوری امروز" value={formatPercent(point.retrievability)} />
            <Stat label="مرور بعدی" value={formatJalali(point.due, { month: "long", day: "numeric" })} />
            <Stat
              label="پایداری"
              value={point.stability < 1 ? "کمتر از ۱ روز" : `${formatNumber(Math.round(point.stability))} روز`}
            />
          </dl>

          {word.data ? (
            <CardBack word={word.data} cardId={point.card_id} initialTab="memory" className="" />
          ) : word.isError ? (
            <p className="text-ink-muted">کارت بارگذاری نشد.</p>
          ) : (
            <div className="h-64 rounded-control bg-line/40" aria-busy="true" aria-label="در حال بارگذاری کارت" />
          )}
        </div>
      )}
    </dialog>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <dt className="text-caption text-ink-muted">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

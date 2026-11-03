"use client";

import { motion } from "motion/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { formatNumber } from "@/lib/fa";
import { digitKey } from "@/lib/placement";
import type { McQuestion } from "@/lib/placement-api";

import { ProgressBar, StageFrame } from "./stage";

const IDK = "idk";

/**
 * Stage 2: one adaptive question per API call. No right/wrong feedback: the next question's
 * band already depends on the answer, and the result screen sums it up. Keys 1–4 pick an
 * option, 5 is «نمی‌دانم». Re-mounted per question (key), so `chosen` starts empty.
 */
export function MultipleChoiceStage({
  question,
  note,
  busy,
  error,
  onAnswer,
}: {
  question: McQuestion;
  note: boolean;
  busy: boolean;
  error: React.ReactNode;
  onAnswer: (answer: string) => void;
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  const choices = [...question.options, { id: IDK, text: "نمی‌دانم" }];

  // One answer per question: a second key press before the re-render would answer the next
  // question with this one's item id. A failed send is retried by the parent.
  const sent = useRef(false);

  function choose(id: string) {
    if (busy || sent.current) return;
    sent.current = true;
    setChosen(id);
    onAnswer(id);
  }

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    const n = digitKey(event.key);
    if (n === null || n > choices.length) return;
    event.preventDefault();
    choose(choices[n - 1].id);
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  return (
    <StageFrame
      title="مرحله‌ی دوم: معنی درست کدام است؟"
      progress={
        <ProgressBar
          value={question.number - 1}
          max={question.total}
          label={`پرسش ${formatNumber(question.number)} از ${formatNumber(question.total)}`}
        />
      }
      note={
        note && (
          <p className="text-caption text-saffron-ink">
            به چند واژه‌ی ساختگی «می‌شناسم» گفتید، برای همین چند پرسش بیشتر می‌پرسیم.
          </p>
        )
      }
      footer={
        <>
          {error}
          <ul className="flex flex-col gap-2">
            {choices.map((option, i) => {
              const idk = option.id === IDK;
              const selected = chosen === option.id;
              return (
                <li key={option.id} className={idk ? "mt-2" : undefined}>
                  <button
                    type="button"
                    onClick={() => choose(option.id)}
                    disabled={busy}
                    aria-pressed={selected}
                    className={`flex min-h-13 w-full items-center gap-3 rounded-control border px-4 py-2 text-start transition-[background-color,border-color] duration-(--dur-press) ease-standard disabled:cursor-progress ${
                      selected
                        ? "border-tile bg-tile-soft"
                        : idk
                          ? "border-transparent text-ink-muted hover:bg-line/40 disabled:opacity-60"
                          : "border-line bg-surface hover:border-tile disabled:opacity-60"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="hidden size-6 shrink-0 items-center justify-center rounded border border-line text-caption text-ink-muted md:flex"
                    >
                      {formatNumber(i + 1)}
                    </span>
                    {option.text}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      }
    >
      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
        className="text-center font-en text-headword font-bold break-words text-ink md:text-headword-lg"
      >
        <bdi lang="en">{question.lemma}</bdi>
      </motion.p>
    </StageFrame>
  );
}

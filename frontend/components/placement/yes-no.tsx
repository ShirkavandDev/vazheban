"use client";

import { motion } from "motion/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { formatNumber } from "@/lib/fa";
import { arrowAnswer, type YesNo } from "@/lib/placement";
import type { PlacementStart } from "@/lib/placement-api";

import { Kbd, ProgressBar, StageFrame } from "./stage";

const choice =
  "flex min-h-16 flex-1 items-center justify-center gap-3 rounded-card border-2 bg-surface px-4 text-lead font-bold " +
  "transition-[background-color,border-color,transform] duration-(--dur-press) ease-standard select-none " +
  "active:scale-[.98] disabled:opacity-50 data-[flash]:scale-[.98]";

/**
 * Stage 1: one word at a time. Answers stay in the browser until the last word, then go to the
 * API in one batch (onDone). Both buttons look the same so neither answer is nudged.
 */
export function YesNoStage({
  items,
  busy,
  error,
  onDone,
}: {
  items: PlacementStart["items"];
  busy: boolean;
  error: React.ReactNode;
  onDone: (answers: YesNo[]) => void;
}) {
  const [answers, setAnswers] = useState<YesNo[]>([]);
  const [flash, setFlash] = useState<YesNo | null>(null);
  const finished = answers.length === items.length;
  const word = items[answers.length];

  // Functional updates: two key presses before a re-render must both count.
  function answer(value: YesNo) {
    if (!busy) setAnswers((prev) => (prev.length < items.length ? [...prev, value] : prev));
  }

  function undo() {
    if (!busy) setAnswers((prev) => prev.slice(0, -1));
  }

  // Submit once per completion; an undo after a failed send re-arms it. The ref survives the
  // route being hidden and shown again (Cache Components), so that can't send twice.
  const submitted = useRef(false);
  const submit = useEffectEvent(() => onDone(answers));
  useEffect(() => {
    if (!finished) submitted.current = false;
    else if (!submitted.current) {
      submitted.current = true;
      submit();
    }
  }, [finished]);

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Backspace") {
      event.preventDefault();
      undo();
      return;
    }
    const value = arrowAnswer(event.key, document.documentElement.dir === "ltr" ? "ltr" : "rtl");
    if (!value) return;
    event.preventDefault();
    setFlash(value);
    answer(value);
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 150);
    return () => clearTimeout(timer);
  }, [flash, answers.length]);

  return (
    <StageFrame
      title="مرحله‌ی اول: این واژه را می‌شناسید؟"
      progress={
        <ProgressBar
          value={answers.length}
          max={items.length}
          label={`${formatNumber(answers.length)} از ${formatNumber(items.length)}`}
        />
      }
      footer={
        <>
          {error}
          {/* Reading order puts «می‌شناسم» first: right in RTL, so → presses it. */}
          <div className="flex gap-3">
            <button
              type="button"
              className={`${choice} border-tile text-tile hover:bg-tile-soft data-[flash]:bg-tile-soft`}
              data-flash={flash === "yes" || undefined}
              disabled={finished || busy}
              onClick={() => answer("yes")}
            >
              می‌شناسم
              <span className="hidden md:inline" aria-hidden="true">
                <Kbd>→</Kbd>
              </span>
            </button>
            <button
              type="button"
              className={`${choice} border-line text-ink hover:border-ink-muted data-[flash]:border-ink-muted`}
              data-flash={flash === "no" || undefined}
              disabled={finished || busy}
              onClick={() => answer("no")}
            >
              نمی‌شناسم
              <span className="hidden md:inline" aria-hidden="true">
                <Kbd>←</Kbd>
              </span>
            </button>
          </div>
          <button
            type="button"
            onClick={undo}
            disabled={answers.length === 0 || busy}
            className="min-h-11 self-center rounded-control px-3 text-ink-muted transition-colors duration-(--dur-press) hover:text-ink disabled:invisible"
          >
            برگشت به واژه‌ی قبلی
          </button>
        </>
      }
    >
      <div aria-live="polite" className="flex min-h-32 items-center justify-center">
        {finished ? (
          <p className="text-ink-muted" aria-busy={busy}>
            در حال بررسی پاسخ‌ها…
          </p>
        ) : (
          <motion.p
            key={answers.length}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
            className="font-en text-headword font-bold break-words text-ink md:text-headword-lg"
          >
            <bdi lang="en">{word.text}</bdi>
          </motion.p>
        )}
      </div>
    </StageFrame>
  );
}

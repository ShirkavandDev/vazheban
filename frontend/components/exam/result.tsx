"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef } from "react";

import { errorMessage } from "@/lib/api/errors";
import { useMe } from "@/lib/auth";
import { verdict } from "@/lib/exam";
import { useCreateExam, useExamResult, useReviewWrong, type Exam, type ExamResult } from "@/lib/exam-api";
import { formatNumber, formatPercent } from "@/lib/fa";
import { sfx } from "@/lib/sfx";

import { Button, buttonClass } from "../button";
import { CheckIcon, CrossIcon } from "../icons";
import { ErrorBox } from "../placement/stage";

/** The end of an exam: the score, what was missed, and what to do about it. */
export function ExamResultView({
  examId,
  onStart,
  onSetup,
}: {
  examId: number;
  onStart: (exam: Exam) => void;
  onSetup: () => void;
}) {
  const result = useExamResult(examId);
  if (result.isError) {
    return (
      <div role="alert" className="flex flex-col gap-3 py-8">
        <ErrorBox>{errorMessage(result.error)}</ErrorBox>
        <Button onClick={() => void result.refetch()} className="self-start">
          تلاش دوباره
        </Button>
      </div>
    );
  }
  if (!result.data) return <div className="h-96 rounded-card border border-line bg-surface" aria-busy="true" aria-label="در حال بارگذاری نتیجه" />;
  return <Summary result={result.data} onStart={onStart} onSetup={onSetup} />;
}

function Summary({ result, onStart, onSetup }: { result: ExamResult; onStart: (exam: Exam) => void; onSetup: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const sound = useMe().data?.sound_effects ?? true;
  const retry = useCreateExam();
  const review = useReviewWrong();
  const wrong = result.items.filter((i) => i.correct === false);
  const right = result.items.filter((i) => i.correct);
  const { title, note } = verdict(result.correct, result.total);
  const share = result.total ? result.correct / result.total : 0;

  const playedFor = useRef<number | null>(null);
  useEffect(() => {
    heading.current?.focus();
    // Once per exam, and only for a good result: a low score gets no fanfare.
    if (sound && share >= 0.6 && playedFor.current !== result.id) sfx.finish();
    playedFor.current = result.id;
  }, [sound, share, result.id]);

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-4 rounded-card border border-line bg-surface p-6 text-center shadow-card sm:flex-row sm:text-start md:p-8">
        <ScoreRing correct={result.correct} total={result.total} />
        <div>
          <h1 ref={heading} tabIndex={-1} className="text-h2 font-semibold outline-none">
            {title}
          </h1>
          <p className="mt-1 max-w-[50ch] text-ink-muted">{note}</p>
        </div>
      </div>

      {wrong.length > 0 && (
        <section aria-labelledby="missed" className="flex flex-col gap-3">
          <h2 id="missed" className="text-lead font-semibold">
            واژه‌هایی که باید مرور شوند
          </h2>
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {wrong.map((item) => (
              <li key={item.item_id} className="flex items-start gap-3 px-4 py-3">
                <span aria-hidden="true" className="mt-2 flex size-6 shrink-0 items-center justify-center rounded-full bg-pomegranate/15 text-pomegranate">
                  <CrossIcon width={14} height={14} strokeWidth={2.4} />
                </span>
                <div className="min-w-0 flex-1">
                  <p>
                    <bdi lang="en" className="font-en text-lead">
                      {item.word.lemma}
                    </bdi>
                    <span className="text-ink-muted"> — {item.word.fa_meanings.slice(0, 2).join("، ")}</span>
                  </p>
                  {item.given && (
                    <p className="text-caption text-ink-muted">
                      پاسخ شما: <bdi lang={/[a-z]/i.test(item.given) ? "en" : undefined}>{item.given}</bdi>
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap gap-3">
            {review.isSuccess ? (
              <p role="status" className="flex min-h-11 items-center gap-3 text-ink-muted">
                {review.data.moved > 0
                  ? `${formatNumber(review.data.moved)} واژه به مرور امروز اضافه شد.`
                  : "این واژه‌ها همین حالا هم در مرور امروز هستند."}
                <Link href="/study" className="text-tile underline">
                  رفتن به مرور
                </Link>
              </p>
            ) : (
              <Button loading={review.isPending} onClick={() => review.mutate(result.id)}>
                افزودن به مرور امروز
              </Button>
            )}
            <Button
              variant="secondary"
              loading={retry.isPending}
              onClick={() =>
                retry.mutate(
                  { scope: "all", mode: result.mode, size: wrong.length, word_ids: wrong.map((i) => i.word.word_id) },
                  { onSuccess: onStart },
                )
              }
            >
              آزمون دوباره از همین‌ها
            </Button>
          </div>
          {(review.isError || retry.isError) && <ErrorBox>{errorMessage(review.error ?? retry.error)}</ErrorBox>}
        </section>
      )}

      {right.length > 0 && (
        <details className="group rounded-card border border-line bg-surface">
          <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3 px-4 font-medium">
            پاسخ‌های درست ({formatNumber(right.length)})
            <span aria-hidden="true" className="text-ink-muted transition-transform duration-(--dur-ui) group-open:rotate-180">
              ▾
            </span>
          </summary>
          <ul className="flex flex-wrap gap-2 border-t border-line p-4">
            {right.map((item) => (
              <li key={item.item_id} className="flex items-center gap-1.5 rounded-control border border-line px-3 py-1">
                <CheckIcon width={16} height={16} className="text-tile" />
                <bdi lang="en" className="font-en">
                  {item.word.lemma}
                </bdi>
                {item.typo && <span className="text-caption text-ink-muted">(املا)</span>}
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="flex flex-wrap gap-3">
        <Button size="lg" variant={wrong.length ? "secondary" : "primary"} onClick={onSetup}>
          آزمون تازه
        </Button>
        <Link href="/dashboard" className={buttonClass("ghost", "lg")}>
          برگشت به امروز
        </Link>
      </div>
      <p className="sr-only">{`نتیجه: ${formatNumber(result.correct)} از ${formatNumber(result.total)}، ${formatPercent(share)}`}</p>
    </section>
  );
}

const R = 52;
const C = 2 * Math.PI * R;

/** The score as a ring that fills once; the number in the middle is the real content. */
function ScoreRing({ correct, total }: { correct: number; total: number }) {
  const share = total ? correct / total : 0;
  return (
    <div className="relative size-36 shrink-0" aria-hidden="true">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90">
        <circle cx="60" cy="60" r={R} fill="none" stroke="var(--line)" strokeWidth="9" />
        <motion.circle
          cx="60"
          cy="60"
          r={R}
          fill="none"
          stroke={share >= 0.6 ? "var(--tile)" : "var(--saffron)"}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={C}
          initial={{ strokeDashoffset: C }}
          animate={{ strokeDashoffset: C * (1 - share) }}
          transition={{ duration: 0.9, ease: [0.2, 0, 0, 1], delay: 0.1 }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-h2 leading-none font-semibold tabular-nums">{formatPercent(share)}</span>
        <span className="mt-1 text-caption text-ink-muted">
          {formatNumber(correct)} از {formatNumber(total)}
        </span>
      </div>
    </div>
  );
}

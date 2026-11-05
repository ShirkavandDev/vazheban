"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { errorMessage } from "@/lib/api/errors";
import { useMe, useUpdateMe } from "@/lib/auth";
import { KIND_TITLE, spellingHint, splitBlank, streakLabel } from "@/lib/exam";
import { examAudioUrl, sendExamAnswer, type Exam, type ExamAnswer, type ExamQuestion } from "@/lib/exam-api";
import { formatNumber } from "@/lib/fa";
import { digitKey } from "@/lib/placement";
import { sfx } from "@/lib/sfx";
import { bareIpa, POS_LABEL, shortcutBlocked } from "@/lib/study";

import { Button } from "../button";
import { inputClass } from "../field";
import { CheckIcon, CrossIcon, SoundOffIcon, SoundOnIcon, SpeakerIcon } from "../icons";
import { ErrorBox, Kbd, ProgressBar } from "../placement/stage";

const EASE = [0.2, 0, 0, 1] as const;
const AUTO_NEXT_MS = 1300; // a right answer moves on by itself; a wrong one waits to be read

/** One exam, one question at a time. Score and streak live here; each question re-mounts. */
export function ExamRun({ exam, onFinish, onQuit }: { exam: Exam; onFinish: () => void; onQuit: () => void }) {
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const { data: me } = useMe();
  const update = useUpdateMe();
  const sound = me?.sound_effects ?? true;
  const question = exam.questions[index];

  function onAnswered(result: ExamAnswer) {
    setScore(result.score);
    setStreak((s) => (result.correct ? s + 1 : 0));
    if (sound) (result.correct ? sfx.correct : sfx.wrong)();
  }

  function next() {
    if (index + 1 >= exam.questions.length) onFinish();
    else setIndex((i) => i + 1);
  }

  const streakText = streakLabel(streak);

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-lead font-medium">آزمون</h1>
          <div className="flex items-center gap-1">
            <motion.span
              key={score}
              initial={{ scale: score > 0 ? 1.18 : 1 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 500, damping: 18 }}
              className="rounded-full bg-tile-soft px-3 text-caption leading-8 font-medium text-ink tabular-nums"
              aria-label={`${formatNumber(score)} پاسخ درست`}
            >
              {formatNumber(score)} درست
            </motion.span>
            <button
              type="button"
              onClick={() => update.mutate({ sound_effects: !sound })}
              aria-pressed={sound}
              aria-label="صدای بازخورد"
              title={sound ? "صدای بازخورد: روشن" : "صدای بازخورد: خاموش"}
              className="flex size-11 items-center justify-center rounded-full text-ink-muted transition-colors duration-(--dur-press) hover:bg-tile-soft hover:text-ink"
            >
              {sound ? <SoundOnIcon /> : <SoundOffIcon />}
            </button>
            <button
              type="button"
              onClick={onQuit}
              className="min-h-11 rounded-control px-3 text-ink-muted transition-colors duration-(--dur-press) hover:bg-tile-soft hover:text-ink"
            >
              خروج
            </button>
          </div>
        </div>
        <ProgressBar
          value={index}
          max={exam.total}
          name="پیشرفت آزمون"
          label={`${formatNumber(index + 1)} از ${formatNumber(exam.total)}`}
        />
        <div className="min-h-7">
          <AnimatePresence>
            {streakText && (
              <motion.p
                key="streak"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-2 text-caption text-saffron-ink"
              >
                <span aria-hidden="true" className="size-2 rounded-full bg-saffron" />
                {streakText}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>

      <QuestionView
        key={question.item_id}
        examId={exam.id}
        question={question}
        last={index + 1 >= exam.questions.length}
        onAnswered={onAnswered}
        onNext={next}
      />
    </section>
  );
}

type Verdict = { result: ExamAnswer; given: string };

function QuestionView({
  examId,
  question,
  last,
  onAnswered,
  onNext,
}: {
  examId: number;
  question: ExamQuestion;
  last: boolean;
  onAnswered: (result: ExamAnswer) => void;
  onNext: () => void;
}) {
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shownAt = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    shownAt.current = performance.now();
    heading.current?.focus();
  }, []);

  function answer(given: string) {
    if (verdict || sending !== null) return;
    setSending(given);
    setError(null);
    sendExamAnswer(examId, question.item_id, given, performance.now() - shownAt.current).then(
      (result) => {
        setVerdict({ result, given });
        setSending(null);
        onAnswered(result);
      },
      (err) => {
        setError(errorMessage(err));
        setSending(null);
      },
    );
  }

  // Right answers move on by themselves after a beat; wrong ones wait for «ادامه».
  const correct = verdict?.result.correct;
  const autoNext = useEffectEvent(() => onNext());
  useEffect(() => {
    if (!correct) return;
    const timer = setTimeout(() => autoNext(), AUTO_NEXT_MS);
    return () => clearTimeout(timer);
  }, [correct]);

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    if (verdict && event.key === "Enter") {
      event.preventDefault();
      onNext();
      return;
    }
    if (shortcutBlocked(event.target as HTMLElement | null, event.key)) return;
    const n = digitKey(event.key);
    if (question.options && n !== null && n <= question.options.length) {
      event.preventDefault();
      answer(String(n - 1));
    }
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: EASE }}
      className="flex flex-col gap-5"
    >
      <article className="rounded-card border border-line bg-surface p-6 shadow-card md:p-8">
        <h2 ref={heading} tabIndex={-1} className="scroll-mt-36 text-caption text-ink-muted outline-none">
          {KIND_TITLE[question.kind]}
        </h2>
        <div className="mt-4">
          <Prompt examId={examId} question={question} />
        </div>
      </article>

      {question.options ? (
        <ul className="flex flex-col gap-2" aria-label="گزینه‌ها">
          {question.options.map((text, i) => (
            <li key={i}>
              <OptionButton
                index={i}
                text={text}
                english={question.kind !== "meaning"}
                verdict={verdict}
                pending={sending === String(i)}
                disabled={verdict !== null || sending !== null}
                onChoose={() => answer(String(i))}
              />
            </li>
          ))}
        </ul>
      ) : (
        <SpellInput question={question} verdict={verdict} busy={sending !== null} onSubmit={answer} />
      )}

      {error && (
        <div role="alert">
          <ErrorBox>{error}</ErrorBox>
        </div>
      )}

      <Feedback verdict={verdict} kind={question.kind} last={last} onNext={onNext} />
    </motion.div>
  );
}

function Prompt({ examId, question }: { examId: number; question: ExamQuestion }) {
  const p = question.prompt;
  const pos = p.pos ? POS_LABEL[p.pos] ?? p.pos : null;
  switch (question.kind) {
    case "meaning":
      return (
        <div className="text-center">
          <p className="font-en text-headword break-words text-ink md:text-headword-lg">
            <bdi lang="en">{p.lemma}</bdi>
          </p>
          <p className="mt-1 flex flex-wrap justify-center gap-x-3 text-ink-muted">
            {p.ipa && (
              <bdi lang="en" className="font-en text-lead">
                /{bareIpa(p.ipa)}/
              </bdi>
            )}
            {pos && <span>{pos}</span>}
          </p>
        </div>
      );
    case "word":
    case "spell":
      return (
        <div className="text-center">
          <p className="text-h3 font-semibold text-ink">{(p.meanings ?? []).join("، ")}</p>
          {pos && <p className="mt-1 text-ink-muted">{pos}</p>}
        </div>
      );
    case "listen":
      return <ListenPrompt src={examAudioUrl(examId, question.item_id)} />;
    case "blank":
      return <BlankPrompt sentence={p.sentence ?? ""} translation={p.translation ?? null} />;
  }
}

function ListenPrompt({ src }: { src: string }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [failed, setFailed] = useState(false);

  function play() {
    audio.current ??= new Audio(src);
    audio.current.currentTime = 0;
    audio.current.play().then(
      () => setFailed(false),
      () => setFailed(true),
    );
  }

  // The click that started the exam (or answered the last question) counts as the gesture.
  const playOnShow = useEffectEvent(play);
  useEffect(() => {
    playOnShow();
    return () => audio.current?.pause();
  }, []);

  return (
    <div className="flex flex-col items-center gap-3 py-2">
      <button
        type="button"
        onClick={play}
        aria-label="پخش دوباره‌ی تلفظ"
        className="flex size-20 items-center justify-center rounded-full border-2 border-tile bg-tile-soft text-tile transition-transform duration-(--dur-press) ease-standard active:scale-95"
      >
        <SpeakerIcon width={36} height={36} />
      </button>
      <p className="text-caption text-ink-muted">{failed ? "برای شنیدن بزنید" : "برای شنیدن دوباره بزنید"}</p>
    </div>
  );
}

function BlankPrompt({ sentence, translation }: { sentence: string; translation: string | null }) {
  const [hint, setHint] = useState(false);
  const [before, after] = splitBlank(sentence);
  return (
    <div className="flex flex-col gap-4">
      <p dir="ltr" lang="en" className="font-en text-h3 leading-relaxed text-ink">
        {before}
        <span className="mx-1 inline-block min-w-20 border-b-2 border-saffron align-baseline">
          <span className="sr-only">(جای خالی)</span>&nbsp;
        </span>
        {after}
      </p>
      {translation && (
        <button
          type="button"
          onClick={() => setHint(true)}
          disabled={hint}
          className="min-h-11 self-start rounded-control px-1 text-start text-ink-muted transition-colors duration-(--dur-press) hover:text-ink disabled:cursor-default"
        >
          <span className="text-caption">ترجمه: </span>
          <span aria-hidden={!hint} className={`transition-[filter] duration-(--dur-ui) ${hint ? "" : "blur-[6px] select-none"}`}>
            {translation}
          </span>
          {!hint && <span className="sr-only">برای دیدن ترجمه بزنید</span>}
        </button>
      )}
    </div>
  );
}

function OptionButton({
  index,
  text,
  english,
  verdict,
  pending,
  disabled,
  onChoose,
}: {
  index: number;
  text: string;
  english: boolean;
  verdict: Verdict | null;
  pending: boolean;
  disabled: boolean;
  onChoose: () => void;
}) {
  const id = String(index);
  const isAnswer = verdict?.result.answer === id;
  const isChosen = verdict?.given === id;
  const tone = !verdict
    ? pending
      ? "border-tile bg-tile-soft"
      : "border-line bg-surface hover:border-tile"
    : isAnswer
      ? "border-tile bg-tile-soft text-ink"
      : isChosen
        ? "border-pomegranate bg-pomegranate/10 text-ink"
        : "border-line bg-surface opacity-55";

  return (
    <motion.button
      type="button"
      onClick={onChoose}
      disabled={disabled}
      aria-pressed={isChosen || pending}
      animate={
        verdict && isChosen
          ? verdict.result.correct
            ? { scale: [1, 1.025, 1] }
            : { x: [0, -7, 7, -4, 4, 0] }
          : { scale: 1, x: 0 }
      }
      transition={{ duration: verdict?.result.correct ? 0.32 : 0.36, ease: EASE }}
      className={`relative flex min-h-14 w-full items-center gap-3 rounded-control border-2 px-4 py-2 text-start transition-[background-color,border-color,opacity] duration-(--dur-ui) ease-standard disabled:cursor-default ${tone}`}
    >
      <span
        aria-hidden="true"
        className="hidden size-6 shrink-0 items-center justify-center rounded border border-line text-caption text-ink-muted md:flex"
      >
        {formatNumber(index + 1)}
      </span>
      <span className={`flex-1 ${english ? "font-en text-lead" : ""}`}>
        {english ? <bdi lang="en">{text}</bdi> : text}
      </span>
      {verdict && isAnswer && <Mark kind="right" burst={isChosen} />}
      {verdict && isChosen && !isAnswer && <Mark kind="wrong" burst={false} />}
      {verdict && (isAnswer || isChosen) && (
        <span className="sr-only">{isAnswer ? "، پاسخ درست" : "، پاسخ شما"}</span>
      )}
    </motion.button>
  );
}

/** The tick (drawn on) or cross at the end of an option; a right pick also sends one soft ring out. */
function Mark({ kind, burst }: { kind: "right" | "wrong"; burst: boolean }) {
  const right = kind === "right";
  return (
    <span className="relative flex size-8 shrink-0 items-center justify-center" aria-hidden="true">
      {burst && (
        <motion.span
          className="absolute inset-0 rounded-full border-2 border-tile"
          initial={{ scale: 0.6, opacity: 0.6 }}
          animate={{ scale: 1.9, opacity: 0 }}
          transition={{ duration: 0.6, ease: EASE }}
        />
      )}
      <motion.span
        initial={{ scale: 0.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 520, damping: 22 }}
        className={`flex size-8 items-center justify-center rounded-full ${right ? "bg-tile text-on-tile" : "bg-pomegranate text-surface"}`}
      >
        {right ? (
          <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
            <motion.path
              d="M5.5 12.5l4.2 4.2 8.8-9.4"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.28, delay: 0.06, ease: EASE }}
            />
          </svg>
        ) : (
          <CrossIcon width={18} height={18} strokeWidth={2.4} />
        )}
      </motion.span>
    </span>
  );
}

function SpellInput({
  question,
  verdict,
  busy,
  onSubmit,
}: {
  question: ExamQuestion;
  verdict: Verdict | null;
  busy: boolean;
  onSubmit: (text: string) => void;
}) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus({ preventScroll: true }), []);
  const p = question.prompt;
  const tone = !verdict ? "" : verdict.result.correct ? "border-tile! bg-tile-soft" : "border-pomegranate! bg-pomegranate/10";

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onSubmit(text);
      }}
    >
      <label htmlFor={`spell-${question.item_id}`} className="text-caption text-ink-muted">
        راهنما:{" "}
        <bdi lang="en" dir="ltr" className="font-en text-lead tracking-normal text-ink">
          {spellingHint(p.first_letter ?? "", p.length ?? 0)}
        </bdi>
      </label>
      <div className="flex gap-2">
        <input
          ref={input}
          id={`spell-${question.item_id}`}
          dir="ltr"
          lang="en"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={64}
          value={text}
          readOnly={verdict !== null}
          onChange={(e) => setText(e.target.value)}
          className={`${inputClass} flex-1 font-en text-lead ${tone}`}
        />
        <Button type="submit" size="lg" loading={busy} disabled={verdict !== null || !text.trim()}>
          بررسی
        </Button>
      </div>
    </form>
  );
}

function Feedback({
  verdict,
  kind,
  last,
  onNext,
}: {
  verdict: Verdict | null;
  kind: ExamQuestion["kind"];
  last: boolean;
  onNext: () => void;
}) {
  const next = useRef<HTMLButtonElement>(null);
  const shown = verdict !== null;
  useEffect(() => {
    if (shown) next.current?.focus({ preventScroll: true });
  }, [shown]);

  return (
    // Thumb zone: pinned above the phone tab bar, so «ادامه» is never below the fold.
    <div
      aria-live="polite"
      className="sticky bottom-[calc(var(--tabbar-height)+env(safe-area-inset-bottom)+0.5rem)] z-10 min-h-28 md:bottom-4"
    >
      <AnimatePresence>
        {verdict && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: EASE }}
            className={`flex flex-col gap-3 rounded-card border p-4 sm:flex-row sm:items-center ${
              verdict.result.correct ? "border-tile/40 bg-tile-soft/70" : "border-pomegranate/30 bg-pomegranate/5"
            }`}
          >
            <div className="flex flex-1 items-start gap-3">
              <span
                aria-hidden="true"
                className={`mt-1 flex size-7 shrink-0 items-center justify-center rounded-full ${
                  verdict.result.correct ? "bg-tile text-on-tile" : "bg-pomegranate text-surface"
                }`}
              >
                {verdict.result.correct ? <CheckIcon width={18} height={18} strokeWidth={2.4} /> : <CrossIcon width={16} height={16} strokeWidth={2.4} />}
              </span>
              <div className="min-w-0">
                <p className="font-semibold">
                  {verdict.result.correct
                    ? verdict.result.typo
                      ? "درست، با یک غلط املایی کوچک"
                      : "درست است"
                    : "این بار نه"}
                </p>
                <p className="text-ink-muted">
                  <bdi lang="en" className="font-en text-lead text-ink">
                    {verdict.result.word.lemma}
                  </bdi>
                  {" — "}
                  {verdict.result.word.fa_meanings.slice(0, 2).join("، ")}
                </p>
                {kind === "spell" && !verdict.result.correct && verdict.given.trim() && (
                  <p className="text-caption text-ink-muted">
                    نوشتید: <bdi lang="en" className="font-en">{verdict.given}</bdi>
                  </p>
                )}
              </div>
            </div>
            <Button ref={next} onClick={onNext} variant={verdict.result.correct ? "secondary" : "primary"} className="shrink-0">
              {last ? "دیدن نتیجه" : "ادامه"}
              <span className="hidden md:inline" aria-hidden="true">
                <Kbd>Enter</Kbd>
              </span>
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

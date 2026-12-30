"use client";

import { useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { useEffect, useEffectEvent, useReducer, useRef } from "react";

import { pronounce } from "@/lib/audio";
import { useMe } from "@/lib/auth";
import { formatNumber } from "@/lib/fa";
import { digitKey } from "@/lib/placement";
import { formatInterval, RATINGS, newReviewId, requeueIndex, shortcutBlocked, type Rating } from "@/lib/study";
import { sendReview, type Queue, type QueueItem, type ReviewResult } from "@/lib/study-api";

import { Button } from "../button";
import { ErrorBox, Kbd, ProgressBar } from "../placement/stage";
import { StudyCard } from "./study-card";
import { SessionSummary, type Tally } from "./summary";

type Item = QueueItem & { key: string; repeat: boolean };
type Review = { index: number; wordId: number; rating: Rating; elapsedMs: number; reviewId: string };

type State = {
  items: Item[];
  cursor: number; // index of the card on screen; === items.length when the queue is used up
  flipped: boolean;
  pending: number; // ratings sent, no answer yet
  failed: Review[];
  tally: Tally;
};

type Action =
  | { type: "flip" }
  | { type: "rate"; rating: Rating }
  | { type: "saved"; review: Review; result: ReviewResult }
  | { type: "failed"; review: Review }
  | { type: "retry" };

function init(queue: Queue): State {
  return {
    items: queue.items.map((item, i) => ({ ...item, key: `${item.word.id}-${i}`, repeat: false })),
    cursor: 0,
    flipped: false,
    pending: 0,
    failed: [],
    tally: { ratings: { 1: 0, 2: 0, 3: 0, 4: 0 }, newWords: 0, repeats: 0, mastered: 0 },
  };
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "flip":
      return state.cursor < state.items.length ? { ...state, flipped: !state.flipped } : state;
    case "rate": {
      // Optimistic: the next card shows at once; the answer may add this one back later.
      const item = state.items[state.cursor];
      if (!item || !state.flipped) return state;
      const { tally } = state;
      return {
        ...state,
        cursor: state.cursor + 1,
        flipped: false,
        pending: state.pending + 1,
        tally: {
          ...tally,
          ratings: { ...tally.ratings, [action.rating]: tally.ratings[action.rating] + 1 },
          newWords: tally.newWords + (item.is_new && !item.repeat ? 1 : 0),
          repeats: tally.repeats + (item.repeat ? 1 : 0),
        },
      };
    }
    case "saved": {
      const { review, result } = action;
      let items = state.items;
      if (result.requeue_in != null) {
        const source = items[review.index];
        const again: Item = {
          ...source,
          key: `${source.word.id}-r${items.length}`,
          repeat: true,
          is_new: false,
          card_id: result.card_id,
          due: result.due,
          state: result.state,
          intervals: result.intervals,
        };
        // Never in place of the card on screen; right away if the queue has run out.
        const floor = state.cursor < items.length ? state.cursor + 1 : state.cursor;
        const at = requeueIndex(review.index, result.requeue_in, floor, items.length);
        items = [...items.slice(0, at), again, ...items.slice(at)];
      }
      return {
        ...state,
        items,
        pending: state.pending - 1,
        tally: { ...state.tally, mastered: state.tally.mastered + (result.newly_mastered ? 1 : 0) },
      };
    }
    case "failed":
      return { ...state, pending: state.pending - 1, failed: [...state.failed, action.review] };
    case "retry":
      return { ...state, failed: [], pending: state.pending + state.failed.length };
  }
}

/** F6: one card at a time; ratings save in the background, in order. */
export function StudySession({
  queue,
  onRestart,
  onMore,
}: {
  queue: Queue;
  onRestart: () => void;
  onMore: (count: number) => void;
}) {
  const [state, dispatch] = useReducer(reducer, queue, init);
  const queryClient = useQueryClient();
  const item = state.items[state.cursor];
  const done = !item;

  // Reviews of one word must reach the server in order (Again before the re-queued Good).
  const chain = useRef<Promise<void>>(Promise.resolve());
  const shownAt = useRef(0);

  function save(review: Review) {
    chain.current = chain.current.then(() =>
      sendReview(review.wordId, review.rating, review.elapsedMs, review.reviewId).then(
        (result) => dispatch({ type: "saved", review, result }),
        () => dispatch({ type: "failed", review }),
      ),
    );
  }

  function rate(rating: Rating) {
    if (!item || !state.flipped) return;
    save({
      index: state.cursor,
      wordId: item.word.id,
      rating,
      elapsedMs: performance.now() - shownAt.current,
      reviewId: newReviewId(),
    });
    dispatch({ type: "rate", rating });
  }

  function retry() {
    const failed = state.failed;
    dispatch({ type: "retry" });
    failed.forEach(save);
  }

  // The clock starts when a card's front appears; with autoplay on (F13) the word is spoken.
  const autoplay = useMe().data?.audio_autoplay ?? false;
  const speakFront = useEffectEvent(() => {
    if (autoplay && item) pronounce(item.word.lemma, item.word.audio_url);
  });
  const itemKey = item?.key;
  useEffect(() => {
    if (!itemKey) return;
    shownAt.current = performance.now();
    speakFront();
  }, [itemKey]);

  // Closing the tab now would lose ratings that are not on the server yet: let the browser ask.
  const unsaved = state.pending > 0 || state.failed.length > 0;
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  // Finished and saved: the dashboard numbers, the word list and exam counts are stale now.
  const settled = done && state.pending === 0;
  useEffect(() => {
    if (!settled) return;
    void queryClient.invalidateQueries({ queryKey: ["stats"] });
    void queryClient.invalidateQueries({ queryKey: ["words", "mine"] });
    void queryClient.invalidateQueries({ queryKey: ["exams"] });
  }, [settled, queryClient]);

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    if (shortcutBlocked(event.target as HTMLElement | null, event.key)) return;
    if (event.key === " ") {
      event.preventDefault();
      dispatch({ type: "flip" });
      return;
    }
    const digit = digitKey(event.key);
    if (digit && digit <= 4 && state.flipped) {
      event.preventDefault();
      rate(digit as Rating);
    }
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const failedNote = state.failed.length > 0 && (
    <div role="alert" className="flex flex-col gap-2">
      <ErrorBox>
        {formatNumber(state.failed.length)} پاسخ ذخیره نشد. اتصال اینترنت را بررسی کنید و دوباره امتحان کنید.
      </ErrorBox>
      <Button variant="secondary" onClick={retry} className="self-start">
        تلاش دوباره
      </Button>
    </div>
  );

  if (done) {
    if (state.pending > 0) {
      return (
        <p className="py-16 text-center text-ink-muted" aria-busy="true">
          در حال ذخیره‌ی آخرین پاسخ…
        </p>
      );
    }
    return (
      <div className="flex flex-col gap-4">
        {failedNote}
        <SessionSummary tally={state.tally} queue={queue} onRestart={onRestart} onMore={onMore} />
      </div>
    );
  }

  const remainingNew = state.items.slice(state.cursor).filter((i) => i.is_new && !i.repeat).length;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="text-lead font-medium">مرور</h1>
          <p className="text-caption text-ink-muted">
            {formatNumber(state.items.length - state.cursor - remainingNew)} مرور ·{" "}
            {formatNumber(remainingNew)} واژه‌ی نو
          </p>
        </div>
        <ProgressBar
          value={state.cursor}
          max={state.items.length}
          name="پیشرفت جلسه"
          label={`${formatNumber(state.cursor + 1)} از ${formatNumber(state.items.length)}`}
        />
      </div>

      {failedNote}

      <motion.div
        key={item.key}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
      >
        <StudyCard word={item.word} cardId={item.card_id} flipped={state.flipped} repeat={item.repeat} />
      </motion.div>

      {/* Screen readers hear the answer when the card turns over. */}
      <p className="sr-only" aria-live="polite">
        {state.flipped ? `پاسخ: ${item.word.fa_meanings.slice(0, 3).join("، ")}` : ""}
      </p>

      {/* Thumb zone: stays above the phone tab bar while the back face scrolls. */}
      <div className="sticky bottom-[calc(var(--tabbar-height)+env(safe-area-inset-bottom))] z-10 -mx-4 border-t border-line bg-paper px-4 py-3 md:bottom-0 md:mx-0 md:border-0 md:px-0">
        {state.flipped ? (
          <RatingBar item={item} onRate={rate} />
        ) : (
          <Button size="lg" onClick={() => dispatch({ type: "flip" })} className="w-full">
            نمایش پاسخ
            <span className="hidden md:inline" aria-hidden="true">
              <Kbd>Space</Kbd>
            </span>
          </Button>
        )}
      </div>
    </section>
  );
}

const tone: Record<Rating, string> = {
  1: "border-line bg-surface text-pomegranate hover:border-pomegranate",
  2: "border-line bg-surface text-ink hover:border-ink-muted",
  3: "border-tile bg-tile text-on-tile hover:bg-[color-mix(in_oklab,var(--tile)_86%,var(--ink))]",
  4: "border-line bg-surface text-ink hover:border-ink-muted",
};

function RatingBar({ item, onRate }: { item: Item; onRate: (rating: Rating) => void }) {
  return (
    <div role="group" aria-label="چقدر خوب یادتان بود؟" className="grid grid-cols-4 gap-2">
      {RATINGS.map(({ value, key, label }) => {
        const interval = formatInterval(item.intervals[key]);
        return (
          <button
            key={value}
            type="button"
            onClick={() => onRate(value)}
            aria-label={`${label}، مرور بعدی: ${interval}`}
            className={`flex min-h-16 flex-col items-center justify-center rounded-control border px-1 leading-tight transition-[background-color,border-color,transform] duration-(--dur-press) ease-standard select-none active:scale-[.97] ${tone[value]}`}
          >
            <span className="flex items-center gap-2 font-medium">
              {label}
              <span className="hidden md:inline" aria-hidden="true">
                <Kbd>{formatNumber(value)}</Kbd>
              </span>
            </span>
            <span className="mt-1 text-caption">{interval}</span>
          </button>
        );
      })}
    </div>
  );
}

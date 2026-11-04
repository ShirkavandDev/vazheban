"use client";

import { AnimatePresence, motion } from "motion/react";
import { useId, useRef, useState } from "react";

import { canSpeak, pronounce } from "@/lib/audio";
import { bareIpa, POS_LABEL } from "@/lib/study";
import type { Word } from "@/lib/study-api";

import { SpeakerIcon } from "../icons";
import { MemoryTab } from "../memory/history-chart";
import { MoviesTab } from "./movies-tab";

const EASE = [0.2, 0, 0, 1] as const;
const HALF_FLIP = 0.16; // s; two halves ≈ --dur-flip

const card = "rounded-card border border-line bg-surface p-6 shadow-card md:p-8";

/**
 * One study card. The flip turns the card edge-on, swaps the face and turns it back, so the
 * taller back face doesn't need a fixed height. MotionConfig (reducedMotion="user") drops the
 * rotation for reduced-motion users and keeps a short fade.
 */
export function StudyCard({
  word,
  cardId,
  flipped,
  repeat,
}: {
  word: Word;
  cardId: number | null;
  flipped: boolean;
  repeat: boolean;
}) {
  return (
    <div className="[perspective:1400px]">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={flipped ? "back" : "front"}
          initial={{ rotateY: flipped ? -90 : 90, opacity: 0.4 }}
          animate={{ rotateY: 0, opacity: 1 }}
          exit={{ rotateY: flipped ? 90 : -90, opacity: 0.4 }}
          transition={{ duration: HALF_FLIP, ease: EASE }}
        >
          {flipped ? <CardBack word={word} cardId={cardId} /> : <Front word={word} repeat={repeat} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Front({ word, repeat }: { word: Word; repeat: boolean }) {
  const [hint, setHint] = useState(false);
  const firstMeaning = word.fa_meanings[0];
  return (
    <article className={`${card} flex min-h-64 flex-col md:min-h-72`} aria-label={`کارت ${word.lemma}، رو`}>
      {repeat && (
        <p className="mb-3 flex items-center gap-2 self-start text-caption text-saffron-ink">
          {/* The saffron dot marks "just before forgetting", as on the landing curve. */}
          <span aria-hidden="true" className="size-2 rounded-full bg-saffron" />
          دوباره، در همین جلسه
        </p>
      )}
      <Headline word={word} size="lg" />
      <div className="mt-auto pt-8">
        {firstMeaning && (
          <button
            type="button"
            onClick={() => setHint(true)}
            disabled={hint}
            className="min-h-11 rounded-control px-1 text-start text-ink-muted transition-colors duration-(--dur-press) hover:text-ink disabled:cursor-default"
          >
            <span className="text-caption">راهنما: </span>
            <span
              aria-hidden={!hint}
              className={`inline-block transition-[filter] duration-(--dur-ui) ${hint ? "" : "blur-[6px] select-none"}`}
            >
              {firstMeaning}
            </span>
            {!hint && <span className="sr-only">برای دیدن اولین معنی بزنید</span>}
          </button>
        )}
      </div>
    </article>
  );
}

export type CardTab = "word" | "memory" | "movies";

const TABS: { id: CardTab; label: string }[] = [
  { id: "word", label: "معنی و کاربرد" },
  { id: "memory", label: "حافظه‌ی من" },
  { id: "movies", label: "در فیلم‌ها" },
];

/** The back face with its tabs; also used by the Memory Field's card drawer. */
export function CardBack({
  word,
  cardId,
  initialTab = "word",
  className = card,
}: {
  word: Word;
  cardId: number | null;
  initialTab?: CardTab;
  className?: string;
}) {
  const [tab, setTab] = useState<CardTab>(initialTab);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const ids = useId(); // hidden routes stay mounted, so tab ids must be unique per card
  const order = TABS;

  // Arrow keys move between tabs; in RTL the next tab is to the left.
  function onTabKey(event: React.KeyboardEvent, index: number) {
    const rtl = document.documentElement.dir !== "ltr";
    const step =
      event.key === (rtl ? "ArrowLeft" : "ArrowRight") ? 1 : event.key === (rtl ? "ArrowRight" : "ArrowLeft") ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = (index + step + order.length) % order.length;
    setTab(order[next].id);
    tabs.current[next]?.focus();
  }

  return (
    <article className={className} aria-label={`کارت ${word.lemma}، پشت`}>
      <Headline word={word} size="md" />

      <div role="tablist" aria-label="بخش‌های کارت" className="mt-6 flex gap-1 overflow-x-auto border-b border-line">
        {order.map(({ id, label }, i) => (
          <button
            key={id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${ids}-tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`${ids}-panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={(e) => onTabKey(e, i)}
            className="-mb-px min-h-11 shrink-0 border-b-2 border-transparent px-3 text-ink-muted transition-colors duration-(--dur-press) hover:text-ink aria-selected:border-tile aria-selected:font-medium aria-selected:text-ink"
          >
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`${ids}-panel-${tab}`} aria-labelledby={`${ids}-tab-${tab}`} className="pt-5">
        {tab === "word" ? (
          <Details word={word} />
        ) : tab === "memory" ? (
          <MemoryTab cardId={cardId} />
        ) : (
          <MoviesTab lemma={word.lemma} />
        )}
      </div>
    </article>
  );
}

function Details({ word }: { word: Word }) {
  const meanings = word.fa_meanings.slice(0, 3);
  return (
    <div className="flex flex-col gap-5">
      {meanings.length > 0 && (
        <ol className="flex flex-col gap-1">
          {meanings.map((meaning, i) => (
            <li key={meaning} className={i === 0 ? "text-lead font-medium" : "text-ink-muted"}>
              {meaning}
            </li>
          ))}
        </ol>
      )}

      {word.en_definition && (
        <p dir="ltr" lang="en" className="max-w-[65ch] font-en text-lead text-ink">
          {word.en_definition}
        </p>
      )}

      {word.example_en && (
        <div className="border-s-2 border-saffron ps-4">
          <p dir="ltr" lang="en" className="font-en text-end text-lead text-ink">
            {word.example_en}
          </p>
          {word.example_fa && <p className="mt-1 text-ink-muted">{word.example_fa}</p>}
        </div>
      )}

      {word.family.length > 0 && (
        <div>
          <h3 className="text-caption text-ink-muted">هم‌خانواده‌ها و شکل‌ها</h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {word.family.map((form) => (
              <li key={form} lang="en" dir="ltr" className="rounded-control border border-line px-3 font-en text-ink">
                {form}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Headline({ word, size }: { word: Word; size: "lg" | "md" }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h2
          className={`font-en break-words text-ink ${
            size === "lg" ? "text-headword md:text-headword-lg" : "text-h2"
          }`}
        >
          <bdi lang="en">{word.lemma}</bdi>
        </h2>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-3 text-ink-muted">
          {word.ipa && (
            <bdi lang="en" className="font-en text-lead">
              /{bareIpa(word.ipa)}/
            </bdi>
          )}
          {word.pos && <span>{POS_LABEL[word.pos] ?? word.pos}</span>}
        </p>
      </div>
      {canSpeak(word.audio_url) && (
        <button
          type="button"
          onClick={() => pronounce(word.lemma, word.audio_url)}
          aria-label={`پخش تلفظ ${word.lemma}`}
          className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line text-tile transition-colors duration-(--dur-press) hover:bg-tile-soft"
        >
          <SpeakerIcon />
        </button>
      )}
    </div>
  );
}

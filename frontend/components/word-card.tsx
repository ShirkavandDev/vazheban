"use client";

import { SpeakerIcon } from "./icons";

export type WordCardData = {
  headword: string;
  ipa?: string;
  pos?: string;
  meaning: string;
  example?: string;
  exampleFa?: string;
  audio?: string;
};

const card = "rounded-card border border-line bg-surface p-6 shadow-card md:p-8";

/**
 * Front-and-back layout of the study card, without the flip (S6). With no `word` it renders
 * the loading skeleton in the same footprint, so the layout does not shift (CLS).
 */
export function WordCardSkeleton({ word }: { word?: WordCardData }) {
  if (!word) {
    return (
      <div className={card} aria-busy="true" aria-label="در حال بارگذاری واژه">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-3">
            <Bar className="h-10 w-48 md:h-14" />
            <Bar className="h-5 w-28" />
          </div>
          <Bar className="size-11 rounded-full" />
        </div>
        <hr className="my-6 border-line" />
        <Bar className="h-6 w-40" />
        <Bar className="mt-4 h-4 w-full max-w-sm" />
        <Bar className="mt-2 h-4 w-3/4 max-w-xs" />
      </div>
    );
  }

  return (
    <article className={card} aria-label={`واژه‌ی ${word.headword}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="font-en text-headword font-bold break-words text-ink md:text-headword-lg">
            <bdi lang="en">{word.headword}</bdi>
          </h3>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-3 text-ink-muted">
            {word.ipa && (
              <bdi lang="en" className="font-en text-lead">
                /{word.ipa}/
              </bdi>
            )}
            {word.pos && <span>{word.pos}</span>}
          </p>
        </div>
        {word.audio && (
          <button
            type="button"
            onClick={() => void new Audio(word.audio).play().catch(() => {})}
            aria-label="پخش تلفظ"
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line text-tile transition-colors duration-(--dur-press) hover:bg-tile-soft"
          >
            <SpeakerIcon />
          </button>
        )}
      </div>
      <hr className="my-6 border-line" />
      <p className="text-lead font-medium">{word.meaning}</p>
      {word.example && (
        <div className="mt-4 border-s-2 border-saffron ps-4">
          {/* LTR sentence, aligned to the card's RTL start edge */}
          <p dir="ltr" lang="en" className="font-en text-end text-lead text-ink">
            {word.example}
          </p>
          {word.exampleFa && <p className="mt-1 text-ink-muted">{word.exampleFa}</p>}
        </div>
      )}
    </article>
  );
}

function Bar({ className }: { className: string }) {
  return <div className={`rounded-control bg-line/60 ${className}`} />;
}

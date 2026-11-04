"use client";

import { useEffect, useRef } from "react";

/**
 * Layout shared by both exam stages: title and progress on top, the word in the middle, the
 * answer buttons at the bottom (the thumb zone on phones; compact on larger screens). The
 * title takes focus on mount so screen readers announce each new stage or question.
 */
export function StageFrame({
  title,
  progress,
  note,
  footer,
  children,
}: {
  title: string;
  progress: React.ReactNode;
  note?: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  return (
    <section className="flex min-h-[calc(100dvh-3.5rem)] flex-col gap-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:min-h-0 md:pt-12">
      <div className="flex flex-col gap-3">
        <h1 ref={heading} tabIndex={-1} className="text-lead font-semibold outline-none">
          {title}
        </h1>
        {progress}
        {note}
      </div>
      <div className="flex flex-1 flex-col justify-center py-6 md:py-20">{children}</div>
      <div className="flex flex-col gap-3">{footer}</div>
    </section>
  );
}

/** Thin bar that fills from inline-start; the label is the accessible value text. */
export function ProgressBar({ value, max, label, name = "پیشرفت" }: { value: number; max: number; label: string; name?: string }) {
  return (
    <div className="flex items-center gap-3">
      <div
        role="progressbar"
        aria-label={name}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={label}
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-line/70"
      >
        <div
          className="h-full rounded-full bg-tile transition-[width] duration-(--dur-ui) ease-standard"
          style={{ width: `${(value / max) * 100}%` }}
        />
      </div>
      <span className="min-w-16 text-end text-caption text-ink-muted tabular-nums">{label}</span>
    </div>
  );
}

/** A key name. Arrows are physical keys, so they are never mirrored. */
export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd dir="ltr" className="inline-block min-w-6 rounded border border-line bg-surface px-1.5 text-center font-fa text-caption leading-6 text-ink">
      {children}
    </kbd>
  );
}

export function ErrorBox({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-control border border-pomegranate/40 bg-pomegranate/10 px-4 py-3 text-pomegranate">
      {children}
    </p>
  );
}

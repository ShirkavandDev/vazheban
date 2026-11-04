"use client";

import { animate, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { formatNumber, formatPercent } from "@/lib/fa";
import { BAND_LABEL, LEVEL_LABEL } from "@/lib/placement";
import type { PlacementResult } from "@/lib/placement-api";

import { Button, buttonClass } from "../button";

const EASE = [0.2, 0, 0, 1] as const;

/** Vocabulary size, range, level, per-band chart, and the next step (sign up or study). */
export function PlacementResultView({
  result,
  guest,
  onRestart,
}: {
  result: PlacementResult;
  guest: boolean;
  onRestart: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  return (
    <section className="flex flex-col gap-8 py-6">
      <div className="flex flex-col gap-1">
        <h1 ref={heading} tabIndex={-1} className="text-lead font-semibold outline-none">
          نتیجه‌ی آزمون تعیین سطح
        </h1>
        <p className="text-ink-muted">اندازه‌ی تخمینی واژگان انگلیسی شما</p>
        <p className="flex items-baseline gap-3">
          <CountUp value={result.estimate} />
          <span className="text-lead">واژه</span>
        </p>
        <p>
          بازه‌ی محتمل: {formatNumber(result.estimate_low)} تا {formatNumber(result.estimate_high)}{" "}
          واژه
        </p>
        <p className="mt-2 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-tile-soft px-3 py-0.5 font-semibold text-tile">
            سطح {LEVEL_LABEL[result.level]}
          </span>
          <span className="text-caption text-ink-muted">برچسب سطح تقریبی است.</span>
        </p>
      </div>

      {!result.reliable && (
        <p className="rounded-card border border-saffron/50 bg-saffron/10 px-4 py-3">
          به {formatPercent(result.false_alarm_rate)} از واژه‌های ساختگی «می‌شناسم» گفتید، برای همین
          این تخمین کم‌اطمینان است و هیچ واژه‌ای را «آشنا» فرض نکردیم. هر وقت خواستید، آزمون را با
          دقت دوباره بدهید.
        </p>
      )}

      <BandChart bands={result.bands} />

      <div className="flex flex-col gap-3 border-t border-line pt-6">
        <KnownWords result={result} guest={guest} />
        <div className="flex flex-wrap items-center gap-3">
          {guest ? (
            <>
              <Link href="/signup" className={buttonClass("primary", "lg")}>
                ساخت حساب و ذخیره‌ی نتیجه
              </Link>
              <Link href="/login" className={buttonClass("secondary", "lg")}>
                ورود
              </Link>
            </>
          ) : (
            <Link href="/study" className={buttonClass("primary", "lg")}>
              شروع مرور
            </Link>
          )}
          <Button variant="ghost" onClick={onRestart}>
            آزمون دوباره
          </Button>
        </div>
      </div>
    </section>
  );
}

function KnownWords({ result, guest }: { result: PlacementResult; guest: boolean }) {
  if (!result.reliable) {
    return guest ? <p>با ساخت حساب، نتیجه‌ی این آزمون ذخیره می‌شود.</p> : null;
  }
  if (guest) {
    return (
      <p className="max-w-[60ch]">
        {formatNumber(result.known_words)} واژه را می‌شناختید. با ساخت حساب، نتیجه ذخیره می‌شود و این
        واژه‌ها فقط گاه‌به‌گاه برای یادآوری کوتاه می‌آیند.
      </p>
    );
  }
  return (
    <p className="max-w-[60ch]">
      {formatNumber(result.cards_added)} واژه‌ی آشنا به واژه‌های شما اضافه شد. این‌ها فقط
      گاه‌به‌گاه برای یادآوری کوتاه می‌آیند.
    </p>
  );
}

/** Counts up from 0 once; screen readers get the final number only. */
function CountUp({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);

  useEffect(() => {
    if (reduce) return;
    const controls = animate(0, value, {
      duration: 1.2,
      ease: EASE,
      onUpdate: (v) => setShown(Math.round(v / 10) * 10),
    });
    return () => controls.stop();
  }, [value, reduce]);

  return (
    <>
      <span aria-hidden="true" className="text-[3.5rem] leading-tight font-semibold text-tile md:text-[4.5rem]">
        {formatNumber(reduce ? value : shown)}
      </span>
      <span className="sr-only">{formatNumber(value)}</span>
    </>
  );
}

/**
 * Share of each frequency band the user knows. One series, so one hue and no legend; every
 * row carries its label and value as text, which doubles as the table view.
 */
function BandChart({ bands }: { bands: PlacementResult["bands"] }) {
  return (
    <figure className="flex flex-col gap-3">
      <figcaption>
        <h2 className="font-semibold">چه سهمی از واژه‌های هر گروه را می‌شناسید</h2>
        <p className="text-caption text-ink-muted">
          واژه‌ها به ترتیب رایج‌بودن در انگلیسی گروه‌بندی شده‌اند؛ هزار اول رایج‌ترین‌ها هستند.
        </p>
      </figcaption>
      <ul className="flex flex-col gap-2">
        {bands.map((band, i) => (
          <li key={band.band} className="grid grid-cols-[8.5rem_1fr_3rem] items-center gap-3 md:grid-cols-[10rem_1fr_3rem]">
            <span className="text-caption">{BAND_LABEL[band.band]}</span>
            <span aria-hidden="true" className="h-3 rounded-e bg-line/50">
              <motion.span
                className="block h-full rounded-e bg-tile"
                initial={{ width: 0 }}
                animate={{ width: `${band.p * 100}%` }}
                transition={{ duration: 0.6, delay: 0.3 + i * 0.06, ease: EASE }}
              />
            </span>
            <span className="text-end text-caption tabular-nums">{formatPercent(band.p)}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

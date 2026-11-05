"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useState } from "react";

import { buttonClass } from "@/components/button";
import { BankProgress } from "@/components/dashboard/bank-progress";
import { StreakHeatmap } from "@/components/dashboard/streak-heatmap";
import { VocabTrend } from "@/components/dashboard/vocab-trend";
import type { Schemas } from "@/lib/api/client";
import { claimedPlacementKey, useMe } from "@/lib/auth";
import { formatJalali, formatNumber } from "@/lib/fa";
import { useExams } from "@/lib/exam-api";
import { LEVEL_LABEL } from "@/lib/placement";
import { useClientQuery } from "@/lib/query";
import { useOverview } from "@/lib/study-api";

const panel = "rounded-card border border-line bg-surface p-5 md:p-6";

/** F11: today's work first (one primary action), then progress. */
export default function DashboardPage() {
  const { data: me } = useMe();
  const overview = useOverview();
  // Set by sign-up/login when it claimed a guest's exam (F2); never fetched.
  const { data: claimed } = useClientQuery<Schemas["PlacementResult"] | null>({
    queryKey: claimedPlacementKey,
    queryFn: () => null,
    staleTime: Infinity,
  });
  const o = overview.data;
  // The heatmap and bank breakdown render in a second pass, so the top of the page (and its
  // LCP) paints first instead of waiting for one long render of everything (S9, Lighthouse).
  const later = useDeferredValue(o, undefined);

  return (
    <section className="flex flex-col gap-6">
      <div>
        {/* Only rendered client-side (me comes from the API), so the date is the viewer's today. */}
        <p className="min-h-[1.9em] text-ink-muted">
          {me && formatJalali(new Date(), { weekday: "long", day: "numeric", month: "long" })}
        </p>
        <h1 className="text-h2 font-semibold [overflow-wrap:anywhere]">
          {me ? (
            <>
              سلام، <bdi>{me.username}</bdi>
            </>
          ) : (
            "سلام"
          )}
        </h1>
      </div>

      {claimed && (
        <p role="status" className="rounded-card border border-tile/40 bg-tile-soft px-4 py-3">
          نتیجه‌ی آزمون تعیین سطح در حساب شما ذخیره شد: حدود {formatNumber(claimed.estimate)} واژه،
          سطح {LEVEL_LABEL[claimed.level]}
          {claimed.cards_added > 0 &&
            `؛ ${formatNumber(claimed.cards_added)} واژه‌ی آشنا به واژه‌های شما اضافه شد`}
          .
        </p>
      )}

      {overview.isError ? (
        <p className={`${panel} text-ink-muted`}>
          آمار بارگذاری نشد.{" "}
          <button type="button" onClick={() => void overview.refetch()} className="min-h-11 text-tile underline">
            دوباره
          </button>
        </p>
      ) : !o || !me ? (
        <div className={`${panel} h-48`} aria-busy="true" aria-label="در حال بارگذاری" />
      ) : (
        <>
          <GuideTip />
          <Today overview={o} onboarded={me.onboarded} />
          {me.onboarded && <ExamPanel />}

          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="آموخته" value={o.review + o.mastered} hint="پایداری حافظه ۲۱ روز یا بیشتر" />
            <Stat label="تثبیت‌شده" value={o.mastered} hint="پایداری ۶۰ روز و سه پاسخ درست پیاپی" />
            <Stat label="در حال یادگیری" value={o.learning} />
            <Stat label="روز پیاپی" value={o.streak_days} />
          </dl>

          <section className={panel} aria-labelledby="vocab-heading">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
              <h2 id="vocab-heading" className="text-lead font-semibold">
                اندازه‌ی واژگان
              </h2>
              {o.estimate_history.length > 0 && (
                <Link href="/placement" className="min-h-11 content-center text-caption text-tile underline">
                  آزمون دوباره
                </Link>
              )}
            </div>
            {o.estimate_history.length === 0 && (
              <div className="mb-4 flex flex-col items-start gap-3">
                <p className="max-w-[60ch] text-ink-muted">
                  هنوز آزمون تعیین سطح نداده‌اید. با آزمون، تخمینی از واژه‌هایی که از قبل می‌دانید
                  به این عدد اضافه می‌شود.
                </p>
                <Link href="/placement" className={buttonClass("secondary", "md")}>
                  آزمون تعیین سطح
                </Link>
              </div>
            )}
            {o.vocab_trend.length > 0 ? (
              <VocabTrend points={o.vocab_trend} />
            ) : (
              <p className="text-caption text-ink-muted">بعد از اولین واژه‌ای که آموخته شود، نمودار اینجا می‌آید.</p>
            )}
          </section>

          <section className={panel} aria-labelledby="streak-heading">
            <h2 id="streak-heading" className="text-lead font-semibold">
              روزهای مرور
            </h2>
            {later ? <StreakHeatmap activity={later.activity} streak={later.streak_days} /> : <div className="h-40" />}
          </section>

          <section className={panel} aria-labelledby="banks-heading">
            <h2 id="banks-heading" className="mb-4 text-lead font-semibold">
              پیشرفت در بانک‌ها
            </h2>
            {later ? <BankProgress banks={later.banks} /> : <div className="h-40" />}
          </section>
        </>
      )}
    </section>
  );
}

function Today({ overview: o, onboarded }: { overview: Schemas["OverviewOut"]; onboarded: boolean }) {
  const newLeft = Math.max(0, o.daily_goal - o.new_today);
  const done = onboarded && o.due_today === 0 && newLeft === 0;
  return (
    <section className={`${panel} flex flex-col gap-4`} aria-labelledby="today-heading">
      <h2 id="today-heading" className="text-lead font-semibold">
        برنامه‌ی امروز
      </h2>
      {onboarded ? (
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-h1 leading-none font-semibold">{formatNumber(o.due_today)}</span>
          <span className="text-ink-muted">
            کارت سررسیده
            {newLeft > 0 && `، و ${formatNumber(newLeft)} واژه‌ی نو`}
          </span>
        </p>
      ) : (
        <p className="max-w-[60ch] text-ink-muted">
          اول بانک واژه و تعداد واژه‌ی نوِ هر روز را انتخاب کنید.
        </p>
      )}
      {done ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-ink-muted">
            کار امروز انجام شد: {formatNumber(o.reviews_today)} مرور. کارت‌ها وقتی برمی‌گردند که وقتش باشد.
          </p>
          <Link href="/study" className={buttonClass("secondary", "md")}>
            یادگیری واژه‌های بیشتر
          </Link>
        </div>
      ) : (
        <Link href="/study" className={buttonClass("primary", "lg", "self-start")}>
          {onboarded ? "شروع مرور" : "انتخاب واژه‌ها و شروع"}
        </Link>
      )}
    </section>
  );
}

const GUIDE_SEEN = "vb-guide-tip";

/** Once per browser, until dismissed or followed: where the guide is. */
function GuideTip() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is client-only
      setShow(localStorage.getItem(GUIDE_SEEN) === null);
    } catch {
      // storage blocked: no tip
    }
  }, []);
  const dismiss = () => {
    setShow(false);
    try {
      localStorage.setItem(GUIDE_SEEN, "1");
    } catch {
      // storage blocked: hidden for this page view
    }
  };
  if (!show) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-saffron/50 bg-saffron/10 px-4 py-3">
      <p className="flex items-center gap-2">
        <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-saffron" />
        تازه آمده‌اید؟ راهنما در پنج دقیقه همه‌چیز را نشان می‌دهد.
      </p>
      <div className="flex items-center gap-1">
        <Link href="/guide" onClick={dismiss} className={buttonClass("secondary", "md")}>
          خواندن راهنما
        </Link>
        <button type="button" onClick={dismiss} className="min-h-11 rounded-control px-3 text-ink-muted hover:bg-line/40">
          بعداً
        </button>
      </div>
    </div>
  );
}

/** Self-test: how many words can be asked, and the last score. */
function ExamPanel() {
  const { data } = useExams();
  if (!data) return null;
  const last = data.history[0];
  const ready = data.eligible >= data.min_words;
  return (
    <section className={`${panel} flex flex-wrap items-center justify-between gap-4`} aria-labelledby="exam-heading">
      <div>
        <h2 id="exam-heading" className="text-lead font-semibold">
          آزمون از واژه‌های من
        </h2>
        <p className="text-ink-muted">
          {ready
            ? last
              ? `${formatNumber(data.eligible)} واژه آماده‌ی آزمون. آخرین نتیجه: ${formatNumber(last.correct)} از ${formatNumber(last.total)}.`
              : `${formatNumber(data.eligible)} واژه آماده‌ی آزمون است. ببینید چقدر به یادتان مانده.`
            : `بعد از مرور دست‌کم ${formatNumber(data.min_words)} واژه، آزمون باز می‌شود.`}
        </p>
      </div>
      {ready && (
        <Link href="/exam" className={buttonClass("secondary", "md")}>
          شروع آزمون
        </Link>
      )}
    </section>
  );
}

function Stat({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-card border border-line bg-surface px-4 py-3" title={hint}>
      <dt className="text-caption text-ink-muted">{label}</dt>
      <dd className="text-h3 font-semibold">{formatNumber(value)}</dd>
    </div>
  );
}

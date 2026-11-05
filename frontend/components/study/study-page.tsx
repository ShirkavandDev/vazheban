"use client";

import Link from "next/link";
import { useState } from "react";

import { errorMessage } from "@/lib/api/errors";
import { useMe } from "@/lib/auth";
import { formatNumber } from "@/lib/fa";
import { NO_MORE, useQueue, type More } from "@/lib/study-api";

import { Button, buttonClass } from "../button";
import { ErrorBox } from "../placement/stage";
import { WordCardSkeleton } from "../word-card";
import { LearnMore } from "./learn-more";
import { OnboardingForm } from "./onboarding";
import { StudySession } from "./session";

/** /study: onboarding the first time (F12), then today's session (F5–F8), then "learn more". */
export function StudyPage() {
  const me = useMe();
  const onboarded = me.data?.onboarded === true;
  // Extra new words asked for after the goal; a new round is a new queue (and a new session).
  const [more, setMore] = useState<More>(NO_MORE);
  // Fetch the queue alongside /me, not after it (LCP); onboarding invalidates it anyway.
  const queue = useQueue(me.data?.onboarded !== false, more);
  const askMore = (count: number) => setMore((m) => ({ count, round: m.round + 1 }));
  // "Anything new?" asks for today's plan again, without extra words.
  const restart = () => setMore((m) => ({ count: 0, round: m.round + 1 }));

  if (me.data && !onboarded) return <OnboardingForm />;

  if (queue.isError) {
    return (
      <div role="alert" className="flex flex-col gap-3 py-8">
        <ErrorBox>{errorMessage(queue.error)}</ErrorBox>
        <Button onClick={() => void queue.refetch()} className="self-start">
          تلاش دوباره
        </Button>
      </div>
    );
  }

  if (!queue.data) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-lead font-medium">مرور</h1>
        <WordCardSkeleton />
      </div>
    );
  }

  const data = queue.data;
  if (data.items.length === 0) {
    const goalMet = data.new_today >= data.daily_goal;
    return (
      <section className="flex flex-col gap-6 py-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-h2 font-semibold">برای امروز کارتی نمانده</h1>
          <p className="max-w-[60ch] text-ink-muted">
            {goalMet
              ? `هدف امروز را انجام دادید: ${formatNumber(data.new_today)} واژه‌ی نو. کارت‌های مرور وقتی برمی‌گردند که وقتش باشد.`
              : "واژه‌ی تازه‌ای در این بانک نمانده و مروری هم سررسید نشده است. از صفحه‌ی «واژه‌ها» بانک یا درس دیگری انتخاب کنید."}
          </p>
        </div>
        {data.more_available && <LearnMore goal={data.daily_goal} goalMet={goalMet} onMore={askMore} />}
        <div className="flex flex-wrap gap-3">
          <Link href="/exam" className={buttonClass("secondary", "md")}>
            آزمون از واژه‌های من
          </Link>
          <Link href="/dashboard" className={buttonClass("ghost", "md")}>
            برگشت به امروز
          </Link>
        </div>
      </section>
    );
  }

  // A fresh fetch (dataUpdatedAt) starts a fresh session.
  return <StudySession key={queue.dataUpdatedAt} queue={data} onRestart={restart} onMore={askMore} />;
}

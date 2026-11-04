"use client";

import Link from "next/link";

import { errorMessage } from "@/lib/api/errors";
import { useMe } from "@/lib/auth";
import { formatNumber } from "@/lib/fa";
import { useQueue } from "@/lib/study-api";

import { Button, buttonClass } from "../button";
import { ErrorBox } from "../placement/stage";
import { WordCardSkeleton } from "../word-card";
import { OnboardingForm } from "./onboarding";
import { StudySession } from "./session";

/** /study: onboarding the first time (F12), then today's session (F5–F8). */
export function StudyPage() {
  const me = useMe();
  const onboarded = me.data?.onboarded === true;
  // Fetch the queue alongside /me, not after it (LCP); onboarding invalidates it anyway.
  const queue = useQueue(me.data?.onboarded !== false);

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
      <section className="flex flex-col gap-4 py-4">
        <h1 className="text-h2 font-semibold">برای امروز کارتی نمانده</h1>
        <p className="max-w-[60ch] text-ink-muted">
          {goalMet
            ? `هدف امروز را انجام دادید: ${formatNumber(data.new_today)} واژه‌ی نو. کارت‌های مرور وقتی برمی‌گردند که وقتش باشد.`
            : "واژه‌ی تازه‌ای در این بانک نمانده و مروری هم سررسید نشده است."}
        </p>
        <Link href="/dashboard" className={buttonClass("secondary", "md", "self-start")}>
          برگشت به امروز
        </Link>
      </section>
    );
  }

  // A fresh fetch (dataUpdatedAt) starts a fresh session.
  return <StudySession key={queue.dataUpdatedAt} queue={data} onRestart={() => void queue.refetch()} />;
}

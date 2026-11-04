"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

import { ApiError } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { formatNumber } from "@/lib/fa";
import type { YesNo } from "@/lib/placement";
import {
  saveGuestPlacement,
  sendMc,
  sendYesNo,
  startPlacement,
  type McQuestion,
  type PlacementResult,
  type PlacementStart,
  type PlacementStep,
} from "@/lib/placement-api";

import { Button } from "../button";
import { MultipleChoiceStage } from "./multiple-choice";
import { PlacementResultView } from "./result";
import { ErrorBox, Kbd } from "./stage";
import { YesNoStage } from "./yes-no";

type State =
  | { phase: "intro" }
  | { phase: "yesno"; start: PlacementStart }
  | { phase: "mc"; start: PlacementStart; question: McQuestion; note: boolean }
  | { phase: "done"; result: PlacementResult; guest: boolean };

type Send = { start: PlacementStart; request: () => Promise<PlacementStep> };

/** The whole exam on one route: intro → yes/no → multiple choice → result. */
export function PlacementExam() {
  const [state, setState] = useState<State>({ phase: "intro" });

  const start = useMutation({
    mutationFn: startPlacement,
    onSuccess: (data) => setState({ phase: "yesno", start: data }),
  });

  const send = useMutation({
    mutationFn: ({ request }: Send) => request(),
    onSuccess: (step, { start }) => {
      if (step.stage === "mc" && step.question) {
        setState({ phase: "mc", start, question: step.question, note: step.false_alarm_note });
      } else if (step.result) {
        const guest = start.guest_token != null;
        if (guest) saveGuestPlacement({ sessionId: start.session_id, guestToken: start.guest_token! });
        setState({ phase: "done", result: step.result, guest });
      }
    },
  });

  function restart() {
    send.reset();
    start.reset();
    setState({ phase: "intro" });
  }

  const sendError = send.isError && (
    <SendError
      error={send.error}
      onRetry={() => send.variables && send.mutate(send.variables)}
      onRestart={restart}
    />
  );

  switch (state.phase) {
    case "intro":
      return <Intro onStart={() => start.mutate()} pending={start.isPending} error={start.error} />;
    case "yesno":
      return (
        <YesNoStage
          items={state.start.items}
          busy={send.isPending}
          error={sendError}
          onDone={(answers: YesNo[]) =>
            send.mutate({ start: state.start, request: () => sendYesNo(state.start, answers) })
          }
        />
      );
    case "mc":
      return (
        <MultipleChoiceStage
          key={state.question.item_id}
          question={state.question}
          note={state.note}
          busy={send.isPending}
          error={sendError}
          onAnswer={(answer) =>
            send.mutate({
              start: state.start,
              request: () => sendMc(state.start, state.question.item_id, answer),
            })
          }
        />
      );
    case "done":
      return <PlacementResultView result={state.result} guest={state.guest} onRestart={restart} />;
  }
}

function Intro({ onStart, pending, error }: { onStart: () => void; pending: boolean; error: Error | null }) {
  return (
    <section className="flex flex-col gap-6 py-4">
      <div>
        <p className="text-ink-muted">حدود {formatNumber(4)} دقیقه</p>
        <h1 className="text-h2 font-semibold">آزمون تعیین سطح</h1>
        <p className="mt-2 max-w-[60ch]">
          تخمین می‌زنیم چند واژه‌ی انگلیسی را می‌شناسید تا واژه‌هایی را که از قبل بلدید دوباره به
          شما درس ندهیم.
        </p>
      </div>

      <ol className="flex flex-col gap-4">
        <Step n={1} title="می‌شناسم یا نمی‌شناسم">
          {formatNumber(80)} واژه را یکی‌یکی می‌بینید. اگر معنی‌اش را می‌دانید «می‌شناسم» بزنید،
          وگرنه «نمی‌شناسم».
        </Step>
        <Step n={2} title="معنی درست">
          برای {formatNumber(12)} تا {formatNumber(15)} واژه، معنی درست را از میان چهار گزینه
          انتخاب می‌کنید. اگر نمی‌دانید، «نمی‌دانم» را بزنید؛ حدس زدن تخمین را خراب می‌کند.
        </Step>
      </ol>

      <p className="rounded-card border border-saffron/50 bg-saffron/10 px-4 py-3">
        <strong className="font-semibold">صادق باشید:</strong> بعضی از واژه‌ها ساختگی‌اند و در
        انگلیسی وجود ندارند. اگر به آن‌ها «می‌شناسم» بگویید، تخمین کم‌اطمینان می‌شود.
      </p>

      <div className="flex flex-col gap-3">
        <div role="alert" aria-live="assertive" className="empty:hidden">
          {error && <ErrorBox>{errorMessage(error)}</ErrorBox>}
        </div>
        <Button size="lg" onClick={onStart} loading={pending} disabled={pending} className="w-full sm:w-auto sm:self-start">
          شروع آزمون
        </Button>
        <p className="text-caption text-ink-muted">
          برای آزمون به حساب نیاز ندارید. اگر حساب ندارید، نتیجه پس از ساخت حساب ذخیره می‌شود.
        </p>
        <p className="hidden text-caption text-ink-muted md:block">
          صفحه‌کلید: <Kbd>→</Kbd> می‌شناسم، <Kbd>←</Kbd> نمی‌شناسم، <Kbd>Backspace</Kbd> واژه‌ی
          قبلی؛ در مرحله‌ی دوم <Kbd>{formatNumber(1)}</Kbd> تا <Kbd>{formatNumber(5)}</Kbd>.
        </p>
      </div>
    </section>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-4">
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface font-semibold text-tile"
      >
        {formatNumber(n)}
      </span>
      <div>
        <h2 className="font-semibold">
          <span className="sr-only">مرحله‌ی {formatNumber(n)}: </span>
          {title}
        </h2>
        <p className="max-w-[60ch] text-ink-muted">{children}</p>
      </div>
    </li>
  );
}

/** Network trouble → retry the same request (answers are kept). A 4xx → start over. */
function SendError({ error, onRetry, onRestart }: { error: Error; onRetry: () => void; onRestart: () => void }) {
  const fatal = error instanceof ApiError && error.status >= 400 && error.status < 500;
  return (
    <div role="alert" className="flex flex-col gap-3">
      <ErrorBox>{errorMessage(error)}</ErrorBox>
      <div className="flex flex-wrap gap-2">
        {!fatal && <Button onClick={onRetry}>تلاش دوباره</Button>}
        <Button variant={fatal ? "primary" : "ghost"} onClick={onRestart}>
          شروع از نو
        </Button>
      </div>
    </div>
  );
}

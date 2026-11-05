"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { examsKey, type Exam } from "@/lib/exam-api";

import { ExamResultView } from "./result";
import { ExamRun } from "./run";
import { ExamSetup } from "./setup";

type View = { name: "setup" } | { name: "run"; exam: Exam } | { name: "result"; examId: number };

/** /exam: choose what to be asked, answer one question at a time with instant feedback, results. */
export function ExamPage() {
  const [view, setView] = useState<View>({ name: "setup" });
  const queryClient = useQueryClient();

  function toSetup() {
    void queryClient.invalidateQueries({ queryKey: examsKey, exact: true });
    setView({ name: "setup" });
  }

  if (view.name === "run") {
    return (
      <ExamRun
        key={view.exam.id}
        exam={view.exam}
        onFinish={() => setView({ name: "result", examId: view.exam.id })}
        onQuit={toSetup}
      />
    );
  }
  if (view.name === "result") {
    return (
      <ExamResultView
        key={view.examId}
        examId={view.examId}
        onStart={(exam) => setView({ name: "run", exam })}
        onSetup={toSetup}
      />
    );
  }
  return <ExamSetup onStart={(exam) => setView({ name: "run", exam })} />;
}

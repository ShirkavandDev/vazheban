import { useMutation, useQueryClient } from "@tanstack/react-query";

import { api, unwrap, type Schemas } from "@/lib/api/client";
import { useClientQuery } from "@/lib/query";

export type ExamsOverview = Schemas["ExamsOverview"];
export type Exam = Schemas["ExamOut"];
export type ExamQuestion = Schemas["ExamQuestion"];
export type ExamAnswer = Schemas["ExamAnswerOut"];
export type ExamResult = Schemas["ExamResultOut"];
export type ExamCreate = Schemas["ExamCreate"];

export const examsKey = ["exams"] as const;

/** How many words can be asked, and the latest finished exams. */
export const useExams = () =>
  useClientQuery({ queryKey: examsKey, queryFn: () => unwrap(api.GET("/exams")), staleTime: 0 });

export const useExamResult = (examId: number | null) =>
  useClientQuery({
    queryKey: [...examsKey, examId],
    queryFn: () => unwrap(api.GET("/exams/{exam_id}", { params: { path: { exam_id: examId! } } })),
    enabled: examId !== null,
    staleTime: Infinity,
  });

export const useCreateExam = () =>
  useMutation({ mutationFn: (body: ExamCreate) => unwrap(api.POST("/exams", { body })) });

/** Grades one answer on the server; the page shows the verdict as soon as it arrives. */
export const sendExamAnswer = (examId: number, itemId: number, answer: string, elapsedMs: number) =>
  unwrap(
    api.POST("/exams/{exam_id}/answers", {
      params: { path: { exam_id: examId } },
      body: { item_id: itemId, answer, elapsed_ms: Math.min(Math.round(elapsedMs), 3_600_000) },
    }),
  );

/** The listening question's audio (an opaque URL: the file name would give the word away). */
export const examAudioUrl = (examId: number, itemId: number) => `/api/exams/${examId}/items/${itemId}/audio`;

/** Missed words become due now, so today's review brings them back. */
export function useReviewWrong() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (examId: number) =>
      unwrap(api.POST("/exams/{exam_id}/review-wrong", { params: { path: { exam_id: examId } } })),
    onSuccess: () => {
      void queryClient.resetQueries({ queryKey: ["study", "queue"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
      void queryClient.invalidateQueries({ queryKey: ["words", "mine"] });
    },
  });
}

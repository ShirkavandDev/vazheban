import { useMutation, useQueryClient } from "@tanstack/react-query";

import { api, ApiError, unwrap, type Schemas } from "@/lib/api/client";
import { meKey } from "@/lib/auth";
import { useClientQuery } from "@/lib/query";

import type { Rating } from "./study";

export type QueueItem = Schemas["QueueItem"];
export type Queue = Schemas["QueueOut"];
export type ReviewResult = Schemas["ReviewOut"];
export type Word = Schemas["WordOut"];

export const queueKey = ["study", "queue"] as const;

/** "Learn more": `count` new words beyond the daily goal; each request gets a new `round`. */
export type More = { count: number; round: number };
export const NO_MORE: More = { count: 0, round: 0 };

/** Today's queue. A session copies it once, so it never refetches by itself. */
export function useQueue(enabled: boolean, more: More = NO_MORE) {
  return useClientQuery({
    queryKey: [...queueKey, more.count, more.round],
    queryFn: () =>
      unwrap(api.GET("/study/queue", { params: { query: more.count > 0 ? { extra: more.count } : {} } })),
    enabled,
    staleTime: Infinity,
  });
}

const RETRY_MS = [800, 2500];

/**
 * Saves one rating; retries twice on network/server errors (not on 4xx). `reviewId` stays the same
 * for every try, so a rating whose reply got lost is not counted twice (see newReviewId).
 */
export async function sendReview(wordId: number, rating: Rating, elapsedMs: number, reviewId: string) {
  const body = {
    word_id: wordId,
    rating,
    elapsed_ms: Math.min(Math.round(elapsedMs), 3_600_000),
    review_id: reviewId,
  };
  for (let attempt = 0; ; attempt++) {
    try {
      return await unwrap(api.POST("/study/review", { body }));
    } catch (error) {
      const clientError = error instanceof ApiError && error.status >= 400 && error.status < 500;
      if (clientError || attempt >= RETRY_MS.length) throw error;
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS[attempt]));
    }
  }
}

export const useBanks = () =>
  useClientQuery({ queryKey: ["banks"], queryFn: () => unwrap(api.GET("/banks")), staleTime: Infinity });

export const useOverview = (enabled = true) =>
  useClientQuery({
    queryKey: ["stats", "overview"],
    queryFn: () => unwrap(api.GET("/stats/overview")),
    enabled,
  });

export type Onboarding = {
  study_bank: "auto" | "504" | "ngsl";
  study_lesson?: number;
  daily_goal: number;
};

/** F12: saves the bank and daily goal and marks onboarding done; the queue starts fresh. */
export function useSaveOnboarding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (choice: Onboarding) =>
      unwrap(api.PATCH("/me", { body: { ...choice, onboarded: true } })),
    onSuccess: (user) => {
      // Reset, not invalidate: a queue fetched before onboarding (StudyPage starts it alongside
      // /me) must not be shown while the new one loads.
      void queryClient.resetQueries({ queryKey: queueKey });
      queryClient.setQueryData(meKey, user);
    },
  });
}

import { keepPreviousData } from "@tanstack/react-query";

import { api, unwrap, type Schemas } from "@/lib/api/client";
import { useClientQuery } from "@/lib/query";

export type MemoryField = Schemas["MemoryFieldOut"];
export type FieldPoint = Schemas["FieldPoint"];
export type CardHistory = Schemas["HistoryOut"];

const DAY_MS = 86_400_000;

/** The field now (the server's clock); refetches whenever the page is shown again. */
export const useMemoryField = () =>
  useClientQuery({
    queryKey: ["stats", "memory-field", "now"],
    queryFn: () => unwrap(api.GET("/stats/memory-field")),
    staleTime: 0,
  });

/**
 * The field `days` ahead of `base` (the "now" response's `at`), for the slider. States and recall
 * at that moment come from the API; the previous answer stays on screen while the next loads.
 */
export function useFieldAhead(base: string | undefined, days: number) {
  return useClientQuery({
    queryKey: ["stats", "memory-field", base, days],
    queryFn: () => {
      const at = new Date(Date.parse(base!) + days * DAY_MS).toISOString();
      return unwrap(api.GET("/stats/memory-field", { params: { query: { at } } }));
    },
    enabled: base !== undefined && days > 0,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

export const useCardHistory = (cardId: number) =>
  useClientQuery({
    queryKey: ["cards", cardId, "history"],
    queryFn: () => unwrap(api.GET("/cards/{card_id}/history", { params: { path: { card_id: cardId } } })),
    staleTime: 0,
  });

export const useWord = (wordId: number | undefined) =>
  useClientQuery({
    queryKey: ["words", wordId],
    queryFn: () => unwrap(api.GET("/words/{word_id}", { params: { path: { word_id: wordId! } } })),
    enabled: wordId !== undefined,
    staleTime: Infinity,
  });

import { api, unwrap, type Schemas } from "@/lib/api/client";
import { useClientQuery } from "@/lib/query";

export type MyWord = Schemas["MyWordOut"];
export type BankWord = Schemas["WordBrief"];

export const myWordsKey = ["words", "mine"] as const;

/** Every card of the learner, with state and recall now; fresh each time the page shows. */
export const useMyWords = () =>
  useClientQuery({
    queryKey: myWordsKey,
    queryFn: () => unwrap(api.GET("/me/words")),
    staleTime: 0,
  });

/** One lesson (504) or level (NGSL) of a bank; bank content never changes at runtime. */
export const useBankWords = (slug: string, lesson: number) =>
  useClientQuery({
    queryKey: ["banks", slug, lesson],
    queryFn: () => unwrap(api.GET("/banks/{slug}/words", { params: { path: { slug }, query: { lesson } } })),
    staleTime: Infinity,
  });

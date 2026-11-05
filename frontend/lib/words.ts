/**
 * Words page helpers (pure, so `npm test` can load them). States, due dates and recall come
 * from the API (GET /me/words); this file only filters, sorts and words them for display.
 */
import { formatNumber } from "./fa.ts";

export type WordState = "due" | "learning" | "review" | "mastered";

/** The fields of a /me/words row these helpers read. */
export type MyWordLike = {
  lemma: string;
  fa_meanings: string[];
  state: WordState;
  maturity: Exclude<WordState, "due">;
  due: string;
  due_today: boolean;
  retrievability: number | null;
  known_from_placement: boolean;
  created_at: string;
};

export type WordFilter = "all" | "today" | "learning" | "learned" | "mastered" | "placement";
export type WordSort = "recent" | "weak" | "due" | "alpha";

export const FILTERS: { id: WordFilter; label: string }[] = [
  { id: "all", label: "همه" },
  { id: "today", label: "مرور امروز" },
  { id: "learning", label: "در حال یادگیری" },
  { id: "learned", label: "آموخته" },
  { id: "mastered", label: "تثبیت‌شده" },
  { id: "placement", label: "از آزمون سطح" },
];

export const SORTS: { id: WordSort; label: string }[] = [
  { id: "recent", label: "تازه‌ترین" },
  { id: "weak", label: "ضعیف‌ترین" },
  { id: "due", label: "نزدیک‌ترین مرور" },
  { id: "alpha", label: "الفبایی" },
];

/** "learned" matches the dashboard: review or mastered maturity (from the API). */
export function matchesFilter(word: MyWordLike, filter: WordFilter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "today":
      return word.due_today;
    case "learning":
      return word.maturity === "learning";
    case "learned":
      return word.maturity !== "learning";
    case "mastered":
      return word.maturity === "mastered";
    case "placement":
      return word.known_from_placement;
  }
}

/** ي/ى → ی, ك → ک, case and outer spaces ignored: what search compares. */
export function searchKey(text: string): string {
  return text.replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/‌/g, " ").trim().toLowerCase();
}

/** English: the headword starts with the query; Persian: a meaning contains it. */
export function matchesQuery(word: MyWordLike, query: string): boolean {
  const q = searchKey(query);
  if (!q) return true;
  if (word.lemma.toLowerCase().startsWith(q)) return true;
  return word.fa_meanings.some((m) => searchKey(m).includes(q));
}

const compare: Record<WordSort, (a: MyWordLike, b: MyWordLike) => number> = {
  recent: (a, b) => b.created_at.localeCompare(a.created_at),
  weak: (a, b) => (a.retrievability ?? -1) - (b.retrievability ?? -1),
  due: (a, b) => a.due.localeCompare(b.due),
  alpha: (a, b) => a.lemma.localeCompare(b.lemma, "en"),
};

export function selectWords<T extends MyWordLike>(
  words: T[],
  { filter, query, sort }: { filter: WordFilter; query: string; sort: WordSort },
): T[] {
  return words.filter((w) => matchesFilter(w, filter) && matchesQuery(w, query)).sort(compare[sort]);
}

export function countByFilter(words: MyWordLike[]): Record<WordFilter, number> {
  const counts = Object.fromEntries(FILTERS.map((f) => [f.id, 0])) as Record<WordFilter, number>;
  for (const w of words) for (const f of FILTERS) if (matchesFilter(w, f.id)) counts[f.id]++;
  return counts;
}

const DAY_MS = 86_400_000;

/** When the card comes back: «امروز», «فردا», «۵ روز دیگر», «۲ ماه دیگر». */
export function dueLabel(word: Pick<MyWordLike, "due" | "due_today">, now = Date.now()): string {
  if (word.due_today) return "امروز";
  const days = Math.max(1, Math.ceil((Date.parse(word.due) - now) / DAY_MS));
  if (days === 1) return "فردا";
  if (days < 30) return `${formatNumber(days)} روز دیگر`;
  if (days < 365) return `${formatNumber(Math.round(days / 30))} ماه دیگر`;
  return `${formatNumber(Math.round(days / 365))} سال دیگر`;
}

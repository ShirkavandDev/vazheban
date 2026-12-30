/**
 * Study-session display helpers (pure, no imports, so `npm test` can load them). Scheduling
 * lives in the backend (services/srs.py): the intervals and re-queue offsets come from the API.
 */

export type Rating = 1 | 2 | 3 | 4;

/** Buttons in reading order; 1–4 on the keyboard. */
export const RATINGS: { value: Rating; key: "again" | "hard" | "good" | "easy"; label: string }[] = [
  { value: 1, key: "again", label: "دوباره" },
  { value: 2, key: "hard", label: "سخت" },
  { value: 3, key: "good", label: "خوب" },
  { value: 4, key: "easy", label: "آسان" },
];

export const POS_LABEL: Record<string, string> = {
  noun: "اسم",
  verb: "فعل",
  adjective: "صفت",
  adverb: "قید",
  preposition: "حرف اضافه",
  conjunction: "حرف ربط",
  determiner: "واژه‌ی تعیین‌کننده",
};

const DAY = 86_400;

function faNumber(value: number): string {
  return new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 }).format(value);
}

/** Seconds until due → "۳ روز", "۲ ماه", "۱٫۵ سال". The scheduler works in whole days. */
export function formatInterval(seconds: number): string {
  const days = seconds / DAY;
  if (days < 1) return "کمتر از یک روز";
  if (days < 30) return `${faNumber(Math.round(days))} روز`;
  if (days < 365) return `${faNumber(Math.round((days / 30) * 2) / 2)} ماه`;
  return `${faNumber(Math.round((days / 365) * 10) / 10)} سال`;
}

/**
 * Where a re-queued card goes: `offset` positions after the card that was rated, but never
 * into the past (the user may already be further on), and at most at the end.
 */
export function requeueIndex(ratedIndex: number, offset: number, cursor: number, length: number): number {
  return Math.min(Math.max(ratedIndex + offset, cursor), length);
}

/** IPA arrives as "/kiːn/"; the card adds its own slashes. */
export function bareIpa(ipa: string): string {
  return ipa.replace(/^[/[]+|[/\]]+$/g, "");
}

/** Deep links for the «در فیلم‌ها» tab (PLAN D5). They open the site; nothing is embedded. */
export function playPhraseUrl(lemma: string): string {
  return `https://www.playphrase.me/#/search?q=${encodeURIComponent(lemma)}`;
}

export function yarnUrl(lemma: string): string {
  return `https://getyarn.io/yarn-find?text=${encodeURIComponent(lemma)}`;
}

/** Ignore study shortcuts while typing, and leave Space to a focused button or link. */
export function shortcutBlocked(target: { tagName?: string; isContentEditable?: boolean; getAttribute?: (n: string) => string | null } | null, key: string): boolean {
  const tag = target?.tagName?.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) return true;
  if (key === " " && (tag === "button" || tag === "a" || target?.getAttribute?.("role") === "tab")) return true;
  return false;
}

/**
 * Idempotency key for one rating (32 hex digits). Not crypto.randomUUID(): browsers only offer
 * that over HTTPS, and the site also runs on plain HTTP.
 */
export function newReviewId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

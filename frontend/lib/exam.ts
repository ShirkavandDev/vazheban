/**
 * Exam display helpers (pure, so `npm test` can load them). Questions, grading and scores come
 * from the API (services/exam.py); this file only labels them.
 */
import { formatNumber } from "./fa.ts";

export type ExamMode = "mixed" | "meaning" | "word" | "listen" | "spell";
export type ExamScope = "all" | "weak" | "recent";
export type QuestionKind = "meaning" | "word" | "listen" | "blank" | "spell";

export const MODES: { id: ExamMode; label: string; hint: string }[] = [
  { id: "mixed", label: "ترکیبی", hint: "همه‌ی انواع پرسش، به نوبت" },
  { id: "meaning", label: "معنی فارسی", hint: "واژه را می‌بینید، معنی را انتخاب می‌کنید" },
  { id: "word", label: "واژه‌ی انگلیسی", hint: "معنی را می‌بینید، واژه را انتخاب می‌کنید" },
  { id: "listen", label: "شنیداری", hint: "تلفظ را می‌شنوید، واژه را انتخاب می‌کنید" },
  { id: "spell", label: "املا", hint: "معنی را می‌بینید، واژه را می‌نویسید" },
];

export const SCOPES: { id: ExamScope; label: string; hint: string }[] = [
  { id: "all", label: "همه‌ی واژه‌های من", hint: "از میان همه‌ی واژه‌هایی که شروع کرده‌اید" },
  { id: "weak", label: "ضعیف‌ترها", hint: "واژه‌هایی که احتمال یادآوری‌شان کمتر است" },
  { id: "recent", label: "تازه‌ها", hint: "واژه‌های هفت روز اخیر" },
];

export const SIZES = [5, 10, 20] as const;

export const KIND_TITLE: Record<QuestionKind, string> = {
  meaning: "معنی این واژه چیست؟",
  word: "کدام واژه این معنی را دارد؟",
  listen: "کدام واژه را می‌شنوید؟",
  blank: "کدام واژه جای خالی را پر می‌کند؟",
  spell: "واژه‌ی انگلیسی را بنویسید",
};

export const MODE_LABEL: Record<string, string> = {
  ...Object.fromEntries(MODES.map((m) => [m.id, m.label])),
};

export const SCOPE_LABEL: Record<string, string> = {
  ...Object.fromEntries(SCOPES.map((s) => [s.id, s.label])),
  retry: "تکرار غلط‌ها",
};

/** A calm verdict for the result screen; never a scolding. */
export function verdict(correct: number, total: number): { title: string; note: string } {
  const share = total > 0 ? correct / total : 0;
  if (share === 1) return { title: "همه درست!", note: "این واژه‌ها خوب در حافظه‌تان نشسته‌اند." };
  if (share >= 0.8) return { title: "عالی", note: "بیشتر واژه‌ها را به خوبی به یاد داشتید." };
  if (share >= 0.6) return { title: "خوب است", note: "چند واژه هنوز مرور لازم دارند." };
  if (share >= 0.4) return { title: "در مسیر درست", note: "واژه‌های غلط را به مرور امروز بیاورید تا محکم شوند." };
  return { title: "شروعِ یک مرور خوب", note: "اشکالی ندارد؛ فراموشی بخشی از یادگیری است. غلط‌ها را مرور کنید." };
}

/** "a _ _ _ _ _ _": the spelling hint (first letter, then one slot per remaining letter). */
export function spellingHint(firstLetter: string, length: number): string {
  return [firstLetter, ...Array.from({ length: Math.max(0, length - 1) }, () => "_")].join(" ");
}

/** "۳ پاسخ درست پیاپی" from three in a row; nothing below that. */
export function streakLabel(streak: number): string | null {
  return streak >= 3 ? `${formatNumber(streak)} پاسخ درست پیاپی` : null;
}

/** The blanked example split around the blank, so the page can style the gap. */
export function splitBlank(sentence: string): [string, string] {
  const at = sentence.indexOf("_____");
  return at < 0 ? [sentence, ""] : [sentence.slice(0, at), sentence.slice(at + 5)];
}

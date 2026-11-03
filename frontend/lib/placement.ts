/**
 * Placement exam display helpers (pure, no imports, so `npm test` can load them). The estimator
 * itself lives in the backend (services/placement.py); nothing here recomputes it.
 */

export type Level = "beginner" | "elementary" | "intermediate" | "upper_intermediate" | "advanced";

/** The backend's level codes. The mapping from V is approximate (PLAN §2.3). */
export const LEVEL_LABEL: Record<Level, string> = {
  beginner: "مبتدی",
  elementary: "پایه",
  intermediate: "متوسط",
  upper_intermediate: "فرامتوسط",
  advanced: "پیشرفته",
};

/** Frequency bands 1–7: ranks 1–1000 … 8001–10000. */
export const BAND_LABEL: Record<number, string> = {
  1: "هزار اول",
  2: "هزار دوم",
  3: "هزار سوم",
  4: "هزار چهارم",
  5: "هزار پنجم",
  6: "هزار ششم تا هشتم",
  7: "هزار نهم و دهم",
};

export type YesNo = "yes" | "no";

/**
 * Arrow keys follow the buttons' positions on screen. The «می‌شناسم» button comes first in
 * reading order, so it sits at inline-start: on the right in RTL (→), on the left in LTR (←).
 */
export function arrowAnswer(key: string, dir: "rtl" | "ltr"): YesNo | null {
  const start = dir === "rtl" ? "ArrowRight" : "ArrowLeft";
  const end = dir === "rtl" ? "ArrowLeft" : "ArrowRight";
  return key === start ? "yes" : key === end ? "no" : null;
}

/** "1"…"9" from a Latin or Persian keyboard ("۳" → 3); null for anything else. */
export function digitKey(key: string): number | null {
  if (/^[1-9]$/.test(key)) return Number(key);
  if (/^[۱-۹]$/.test(key)) return key.charCodeAt(0) - 0x06f0;
  return null;
}

/** A finished guest exam, kept in localStorage until it is claimed after sign-up (F2). */
export type GuestPlacement = { sessionId: number; guestToken: string };

export const GUEST_KEY = "vb_guest_placement";

export function parseGuestPlacement(raw: string | null): GuestPlacement | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<GuestPlacement>;
    return Number.isInteger(value.sessionId) && typeof value.guestToken === "string"
      ? { sessionId: value.sessionId!, guestToken: value.guestToken }
      : null;
  } catch {
    return null;
  }
}

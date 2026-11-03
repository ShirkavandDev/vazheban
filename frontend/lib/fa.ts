/** Persian formatting and input helpers. Display goes through these, never raw numbers/dates. */

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/** "12/3" → "۱۲/۳". Only swaps digits; use formatNumber for grouping. */
export function toFaDigits(value: number | string): string {
  return String(value).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

const numberFormat = new Intl.NumberFormat("fa-IR");

/** 2809 → "۲٬۸۰۹". */
export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

const percentFormat = new Intl.NumberFormat("fa-IR", { style: "percent", maximumFractionDigits: 0 });

/** 0.85 → "۸۵٪". */
export function formatPercent(share: number): string {
  return percentFormat.format(share);
}

const jalaliDefault: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric" };

/** Jalali (Solar Hijri) date with Persian digits: "۱۳ آبان ۱۴۰۵". */
export function formatJalali(
  date: Date | string | number,
  options: Intl.DateTimeFormatOptions = jalaliDefault,
): string {
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", options).format(new Date(date));
}

/**
 * Normalise typed text: Arabic ي/ى → ی, ك → ک, Persian and Arabic-Indic digits → ASCII,
 * so the backend and number parsing see one spelling. Never apply to passwords.
 */
export function normalisePersianInput(text: string): string {
  return text
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

const jalaliParts = new Intl.DateTimeFormat("fa-IR-u-ca-persian-nu-latn", {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  timeZone: "UTC",
});

/**
 * Jalali year/month/day of a calendar day given as "YYYY-MM-DD" (the API's Tehran days).
 * Day strings are read as UTC midnight and formatted in UTC, so no time zone can shift them.
 */
export function jalaliOf(day: string): { year: number; month: number; day: number } {
  const parts = jalaliParts.formatToParts(new Date(`${day}T00:00:00Z`));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

/** "YYYY-MM-DD" → "۱۳ آبان" (or with other options), without time-zone shifts. */
export function formatDay(day: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" }) {
  return formatJalali(`${day}T00:00:00Z`, { ...options, timeZone: "UTC" });
}

/** Today in Tehran as "YYYY-MM-DD": the API's day boundary, whatever the device's zone. */
export function tehranToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran" }).format(now);
}

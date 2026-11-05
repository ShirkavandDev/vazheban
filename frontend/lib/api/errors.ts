import { toFaDigits } from "@/lib/fa";

import { ApiError } from "./client";

const messages: Record<string, string> = {
  username_taken: "این نام کاربری گرفته شده است. نام دیگری انتخاب کنید.",
  bad_credentials: "نام کاربری یا رمز عبور درست نیست.",
  invalid: "اطلاعات واردشده معتبر نیست. فیلدها را بررسی کنید.",
  placement_not_found: "این آزمون دیگر در دسترس نیست. آزمون را از نو شروع کنید.",
  placement_finished: "این آزمون پیش‌تر تمام شده است. آزمون را از نو شروع کنید.",
  stage_mismatch: "پاسخ‌ها با وضعیت آزمون جور نیست. آزمون را از نو شروع کنید.",
  not_enough_words: "برای آزمون هنوز واژه‌ی کافی ندارید. اول چند واژه را مرور کنید.",
  exam_not_found: "این آزمون پیدا نشد. یک آزمون تازه شروع کنید.",
  already_answered: "به این پرسش پیش‌تر پاسخ داده‌اید.",
  network: "اتصال به سرور برقرار نشد. اتصال اینترنت را بررسی کنید و دوباره امتحان کنید.",
  server: "خطایی در سرور رخ داد. کمی بعد دوباره امتحان کنید.",
};

/** Persian message for any error thrown by an API call. */
export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return messages.server;
  if (error.code === "rate_limited") {
    const wait = error.retryAfter ? `${toFaDigits(error.retryAfter)} ثانیه` : "یک دقیقه";
    return `تلاش‌های ورود زیاد بود. ${wait} صبر کنید و دوباره امتحان کنید.`;
  }
  return messages[error.code] ?? messages.server;
}

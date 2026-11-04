import type { Metadata } from "next";
import Link from "next/link";

import { buttonClass } from "@/components/button";
import { HeroCurve } from "@/components/landing/hero-curve";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata: Metadata = { title: { absolute: "واژه‌بان: هر واژه، درست پیش از فراموشی" } };

/** F16, for visitors (proxy.ts sends signed-in users to /dashboard). Static; no API calls. */
export default function LandingPage() {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-2 px-4 md:px-8">
        <Logo size={28} />
        <nav aria-label="حساب" className="flex items-center gap-1">
          <ThemeToggle />
          <Link href="/login" className={buttonClass("ghost", "md")}>
            ورود
          </Link>
          <Link href="/signup" className={buttonClass("secondary", "md", "max-sm:hidden")}>
            ساخت حساب
          </Link>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 md:px-8">
        <section className="grid items-center gap-8 py-8 md:grid-cols-[1fr_1.15fr] md:py-16">
          <div className="flex flex-col items-start gap-5">
            <h1 className="text-h1 font-semibold">هر واژه، درست پیش از فراموشی</h1>
            <p className="max-w-[46ch] text-lead text-ink-muted">
              واژه‌بان برای هر واژه‌ی انگلیسی جدا حساب می‌کند که کِی دوباره ببینیدش: درست وقتی
              که در آستانه‌ی فراموشی است، نه زودتر و نه دیرتر.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/placement" className={buttonClass("primary", "lg")}>
                آزمون تعیین سطح
              </Link>
              <span className="text-caption text-ink-muted">حدود ۴ دقیقه، بدون ساخت حساب</span>
            </div>
          </div>
          <div className="rounded-card border border-line bg-surface p-4 shadow-card md:p-6">
            <HeroCurve />
          </div>
        </section>

        <ol className="flex flex-col gap-12 border-t border-line py-12 md:gap-16 md:py-16">
          <Step
            n="۱"
            title="آزمون: اول ببینیم چه می‌دانید"
            visual={<ExamVisual />}
          >
            چند ده واژه می‌بینید و می‌گویید می‌شناسید یا نه؛ بعد چند پرسش چهارگزینه‌ای. چند واژه‌ی
            ساختگی هم در آزمون هست تا حدس زدن نتیجه را بالا نبرد. حاصل: تخمینی از اندازه‌ی
            واژگانتان، و واژه‌هایی که لازم نیست از اول بخوانید.
          </Step>
          <Step n="۲" title="کارت‌ها: هر روز چند واژه، بی‌عجله" visual={<CardVisual />}>
            هر روز کارت‌های سررسیده را مرور می‌کنید و چند واژه‌ی نو، به تعدادی که خودتان
            انتخاب کرده‌اید. هر کارت تلفظ، معنی فارسی و نمونه‌ی کاربرد در فیلم‌ها را دارد. بعد از
            دیدن پاسخ می‌گویید چقدر راحت یادتان آمد؛ مرور بعدی از همین پاسخ حساب می‌شود.
          </Step>
          <Step n="۳" title="حافظه: ببینید چه چیزی دارد فراموش می‌شود" visual={<FieldVisual />}>
            هر واژه‌ای که خوانده‌اید نقطه‌ای روی منحنی فراموشی خودش است. زمان را جلو ببرید تا
            ببینید اگر یک هفته مرور نکنید، کدام واژه‌ها از دست می‌روند.
          </Step>
        </ol>

        <section className="mb-16 flex flex-col items-start gap-4 rounded-card border border-line bg-surface p-6 md:flex-row md:items-center md:justify-between md:p-8">
          <div>
            <h2 className="text-h3 font-medium">از آزمون شروع کنید</h2>
            <p className="text-ink-muted">نتیجه را بعد از ساخت حساب نگه می‌داریم</p>
          </div>
          <Link href="/placement" className={buttonClass("primary", "lg")}>
            شروع آزمون تعیین سطح
          </Link>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-5xl px-4 text-caption text-ink-muted md:px-8">
        <p className="border-t border-line py-6">
        فهرست واژه‌ها: ۵۰۴ واژه و <bdi lang="en">NGSL</bdi>. معنی‌ها از فرهنگ‌های آزاد{" "}
        <bdi lang="en">VahidN</bdi>، تلفظ و تعریف انگلیسی از ویکی‌واژه و ویکی‌انبار، با مجوز <bdi lang="en">CC BY-SA</bdi>.
        </p>
      </footer>
    </div>
  );
}

function Step({
  n,
  title,
  visual,
  children,
}: {
  n: string;
  title: string;
  visual: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <li className="grid items-center gap-6 md:grid-cols-[1.2fr_1fr] md:gap-12">
      <div className="flex gap-4">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full border border-tile text-tile"
        >
          {n}
        </span>
        <div>
          <h2 className="text-h3 font-medium">{title}</h2>
          <p className="mt-2 max-w-[60ch] text-ink-muted">{children}</p>
        </div>
      </div>
      <div aria-hidden="true">{visual}</div>
    </li>
  );
}

const mini = "rounded-card border border-line bg-surface p-5";

function ExamVisual() {
  return (
    <div className={`${mini} flex flex-col items-center gap-4`}>
      <span lang="en" dir="ltr" className="font-en text-headword">
        reluctant
      </span>
      <div className="flex gap-2">
        <span className={buttonClass("secondary", "md", "pointer-events-none")}>نمی‌شناسم</span>
        <span className={buttonClass("primary", "md", "pointer-events-none")}>می‌شناسم</span>
      </div>
    </div>
  );
}

function CardVisual() {
  const ratings = ["دوباره", "سخت", "خوب", "آسان"];
  return (
    <div className={`${mini} flex flex-col gap-3`}>
      <div className="flex items-baseline justify-between gap-3">
        <span lang="en" dir="ltr" className="font-en text-h2">
          abandon
        </span>
        <span lang="en" dir="ltr" className="font-en text-ink-muted">
          /əˈbændən/
        </span>
      </div>
      <p>رها کردن، ترک کردن</p>
      <div className="grid grid-cols-4 gap-1.5 text-caption">
        {ratings.map((r) => (
          <span key={r} className="rounded-control border border-line py-1 text-center">
            {r}
          </span>
        ))}
      </div>
    </div>
  );
}

/** A few words on one decay curve, coloured like the Memory Field's states. */
function FieldVisual() {
  const dots = [
    [0.04, "--mf-mastered"],
    [0.12, "--mf-mastered"],
    [0.2, "--mf-review"],
    [0.3, "--mf-review"],
    [0.38, "--mf-learning"],
    [0.5, "--mf-learning"],
    [0.62, "--mf-due"],
    [0.78, "--mf-due"],
  ] as const;
  const r = (t: number) => Math.exp(-t * 1.4);
  const px = (t: number) => 12 + t * 276;
  const py = (t: number) => 12 + (1 - r(t)) * 96;
  const d = Array.from({ length: 41 }, (_, k) => k / 40)
    .map((t, k) => `${k ? "L" : "M"}${px(t).toFixed(1)},${py(t).toFixed(1)}`)
    .join(" ");
  return (
    <div className={mini} dir="ltr">
      <svg viewBox="0 0 300 120" className="h-auto w-full">
        <path d={d} fill="none" stroke="var(--line)" strokeWidth={2} />
        {dots.map(([t, colour]) => (
          <circle key={t} cx={px(t)} cy={py(t)} r={6} fill={`var(${colour})`} stroke="var(--surface)" strokeWidth={2} />
        ))}
      </svg>
    </div>
  );
}

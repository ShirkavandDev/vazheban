import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { Logo } from "@/components/logo";
import { MemoryCurve } from "@/components/memory-curve";
import { ThemeToggle } from "@/components/theme-toggle";
import { WordCardSkeleton, type WordCardData } from "@/components/word-card";
import { toFaDigits } from "@/lib/fa";

import { Swatches } from "./swatches";

export const metadata: Metadata = { title: "راهنمای سبک" };

const SAMPLE: WordCardData = {
  headword: "abandon",
  ipa: "əˈbændən",
  pos: "فعل",
  meaning: "رها کردن؛ ترک کردن",
  example: "She had to abandon her old car in the snow.",
  exampleFa: "مجبور شد ماشین قدیمی‌اش را در برف رها کند.",
  audio: "/audio/abandon.mp3",
};

const TYPE_SCALE = [
  { cls: "text-h1", name: "h1", px: 39 },
  { cls: "text-h2", name: "h2", px: 31 },
  { cls: "text-h3", name: "h3", px: 25 },
  { cls: "text-lead", name: "lead", px: 20 },
  { cls: "text-body", name: "body", px: 16 },
  { cls: "text-caption", name: "caption", px: 14 },
];

const SPACING = [4, 8, 12, 16, 24, 32, 48, 64];

const MOTION = [
  { token: "--dur-press", ms: 120, use: "فشردن دکمه و رفتن نشانگر روی آن" },
  { token: "--dur-ui", ms: 200, use: "نشانگر منو، تغییر پوسته" },
  { token: "--dur-flip", ms: 320, use: "برگرداندن کارت" },
  { token: "--dur-draw", ms: 600, use: "کشیدن منحنی‌ها" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-line pt-6">
      <h3 className="text-lead font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function ThemePanel({ theme }: { theme: "light" | "dark" }) {
  return (
    <div data-theme={theme} className="flex min-w-0 flex-col gap-8 rounded-card border border-line bg-paper p-5 text-ink md:p-8">
      <h2 className="text-h3 font-semibold">{theme === "light" ? "پوسته‌ی روشن" : "پوسته‌ی تیره"}</h2>

      <Section title="رنگ‌ها">
        <Swatches />
      </Section>

      <Section title="حروف">
        <ul className="flex flex-col gap-2">
          {TYPE_SCALE.map((t) => (
            <li key={t.name} className="flex items-baseline gap-4">
              <span className="w-20 shrink-0 text-caption text-ink-muted">
                <bdi>{t.name}</bdi> {toFaDigits(t.px)}
              </span>
              <span className={`${t.cls} min-w-0 truncate`}>واژه‌ها را پیش از فراموشی مرور کنید</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
          <bdi lang="en" className="font-en text-headword md:text-headword-lg">
            meticulous
          </bdi>
          <bdi lang="en" className="font-en text-lead text-ink-muted">
            /məˈtɪkjələs/
          </bdi>
        </div>
        <p className="text-caption text-ink-muted">
          فارسی: وزیرمتن. واژه و آوانویسی انگلیسی: <bdi>Gentium Book Plus</bdi>.
        </p>
      </Section>

      <Section title="فاصله و گوشه">
        <ul className="flex flex-col gap-1.5">
          {SPACING.map((s) => (
            <li key={s} className="flex items-center gap-3 text-caption text-ink-muted">
              <span className="w-8 shrink-0">{toFaDigits(s)}</span>
              <span className="h-3 rounded-full bg-tile" style={{ width: s * 2 }} />
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-4 text-caption text-ink-muted">
          <div className="flex size-20 items-end rounded-control border border-line bg-surface p-2">کنترل ۸</div>
          <div className="flex size-20 items-end rounded-card border border-line bg-surface p-2">کارت ۱۴</div>
          <div className="flex h-10 items-center rounded-full border border-line bg-surface px-4">قرص</div>
        </div>
      </Section>

      <Section title="دکمه‌ها">
        <div className="flex flex-wrap gap-3">
          <Button>شروع مرور</Button>
          <Button variant="secondary">بعداً</Button>
          <Button variant="ghost">جزئیات</Button>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button loading>در حال ذخیره</Button>
          <Button disabled>غیرفعال</Button>
          <Button size="lg">دکمه‌ی بزرگ</Button>
        </div>
      </Section>

      <Section title="فیلدها">
        <Field label="نام کاربری" dir="ltr" defaultValue="sara_k" hint="حروف انگلیسی، رقم و . _ -" />
        <Field label="رمز عبور" type="password" defaultValue="secret-pass" />
        <Field label="هدف روزانه" defaultValue="۲۰۰۰" error="عددی بین ۱ تا ۲۰۰ وارد کنید." />
        <Field label="غیرفعال" defaultValue="قابل ویرایش نیست" disabled />
      </Section>

      <Section title="کارت واژه">
        <WordCardSkeleton word={SAMPLE} />
        <WordCardSkeleton />
      </Section>

      <Section title="منحنی حافظه">
        <MemoryCurve className="h-auto w-full" label="نمونه‌ی منحنی فراموشی" />
      </Section>
    </div>
  );
}

export default function StyleguidePage() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-6 md:px-8 md:py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Link href="/" aria-label="واژه‌بان">
          <Logo />
        </Link>
        <ThemeToggle />
      </header>
      <div className="flex flex-col gap-2">
        <h1 className="text-h1 font-semibold">راهنمای سبک</h1>
        <p className="max-w-[65ch] text-ink-muted">
          کاغذ گرم، جوهر تیره، یک رنگ فیروزه‌ای برای اقدام و یک رنگ زعفرانی برای موعد مرور. هر دو
          پوسته کنار هم آمده‌اند؛ رنگ‌ها از متغیرهای <bdi>globals.css</bdi> خوانده می‌شوند.
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-h3 font-semibold">حرکت</h2>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {MOTION.map((m) => (
            <li key={m.token} className="rounded-control border border-line bg-surface px-4 py-3">
              <bdi dir="ltr" className="font-medium">{m.token}</bdi>
              <span className="text-ink-muted"> {toFaDigits(m.ms)} میلی‌ثانیه</span>
              <p className="text-caption text-ink-muted">{m.use}</p>
            </li>
          ))}
        </ul>
        <p className="text-caption text-ink-muted">
          با «کاهش حرکت» در تنظیمات دستگاه، همه‌ی زمان‌ها صفر می‌شوند.
        </p>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <ThemePanel theme="light" />
        <ThemePanel theme="dark" />
      </div>
    </div>
  );
}

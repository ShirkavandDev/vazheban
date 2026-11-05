import type { Metadata } from "next";
import Link from "next/link";

import { buttonClass } from "@/components/button";
import { MemoryCurve } from "@/components/memory-curve";
import { Kbd } from "@/components/placement/stage";

export const metadata: Metadata = { title: "راهنما" };

const SECTIONS = [
  { id: "method", title: "روش واژه‌بان" },
  { id: "start", title: "شروع" },
  { id: "study", title: "مرور روزانه" },
  { id: "words", title: "واژه‌ها" },
  { id: "exam", title: "آزمون" },
  { id: "memory", title: "حافظه" },
  { id: "keys", title: "میان‌برها" },
  { id: "faq", title: "پرسش‌های رایج" },
] as const;

const RATINGS = [
  {
    label: "دوباره",
    tone: "border-line text-pomegranate",
    text: "یادتان نیامد. کارت چند کارت بعد در همین جلسه برمی‌گردد و فردا هم دوباره می‌آید.",
  },
  {
    label: "سخت",
    tone: "border-line text-ink",
    text: "یادتان آمد، ولی با زحمت. فاصله‌ی مرور بعدی کوتاه‌تر می‌شود.",
  },
  {
    label: "خوب",
    tone: "border-tile bg-tile text-on-tile",
    text: "یادتان آمد. انتخاب معمول شما؛ فاصله‌ها کم‌کم بلندتر می‌شوند.",
  },
  {
    label: "آسان",
    tone: "border-line text-ink",
    text: "فوری و بی‌زحمت. کارت خیلی دیرتر برمی‌گردد.",
  },
];

const KEYS: { keys: string[]; where: string; what: string }[] = [
  { keys: ["Space"], where: "مرور", what: "نمایش پاسخ (برگرداندن کارت)" },
  { keys: ["1", "2", "3", "4"], where: "مرور", what: "دوباره، سخت، خوب، آسان" },
  { keys: ["1", "2", "3", "4"], where: "آزمون", what: "انتخاب گزینه" },
  { keys: ["Enter"], where: "آزمون", what: "بررسی پاسخ املا، یا رفتن به پرسش بعد" },
  { keys: ["→", "←"], where: "آزمون تعیین سطح", what: "می‌شناسم / نمی‌شناسم" },
  { keys: ["Backspace"], where: "آزمون تعیین سطح", what: "برگشتن یک قدم" },
];

const FAQ = [
  {
    q: "اگر یک روز مرور نکنم چه می‌شود؟",
    a: "هیچ چیز از دست نمی‌رود. کارت‌های سررسیده منتظر می‌مانند و دفعه‌ی بعد اول می‌آیند. برنامه‌ریز، فاصله‌ی واقعی را حساب می‌کند و برنامه را خودش تنظیم می‌کند.",
  },
  {
    q: "چرا بعضی واژه‌ها بعد از چند ماه دوباره می‌آیند؟",
    a: "هر پاسخ درست، حافظه‌ی آن واژه را پایدارتر می‌کند و فاصله‌ی مرور بعدی بلندتر می‌شود. یک مرور کوتاه بعد از چند ماه، واژه را برای مدت خیلی بیشتری نگه می‌دارد.",
  },
  {
    q: "«آموخته» و «تثبیت‌شده» یعنی چه؟",
    a: "واژه وقتی «آموخته» است که پایداری حافظه‌اش به ۲۱ روز برسد. «تثبیت‌شده» یعنی پایداری ۶۰ روز یا بیشتر و سه پاسخ درستِ پیاپی. واژه‌های تثبیت‌شده هم گاهی، با فاصله‌ی زیاد، مرور می‌شوند.",
  },
  {
    q: "هدف روزانه را عوض کنم یا بیشتر یاد بگیرم؟",
    a: "در «تنظیمات» هدف روزانه را عوض کنید. هر وقت هدف امروز تمام شد، در پایان مرور می‌توانید یک، پنج یا ده واژه‌ی دیگر هم بیاورید.",
  },
  {
    q: "آزمون روی برنامه‌ی مرور اثر دارد؟",
    a: "خودِ آزمون برنامه را عوض نمی‌کند. اگر در پایان «افزودن به مرور امروز» را بزنید، واژه‌های غلط همان روز در مرور می‌آیند تا دوباره محکم شوند.",
  },
  {
    q: "صدای تلفظ پخش نمی‌شود.",
    a: "صدای دستگاه را بررسی کنید. اگر فایل تلفظ واژه‌ای نباشد، مرورگر خودش واژه را می‌خواند. صدای بازخورد آزمون را در «تنظیمات» یا با دکمه‌ی بلندگو در خود آزمون خاموش و روشن کنید.",
  },
];

/** How to use the whole system, in reading order. Static: no data, no client code. */
export default function GuidePage() {
  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <h1 className="text-h2 font-semibold">راهنمای واژه‌بان</h1>
        <p className="max-w-[62ch] text-lead text-ink-muted">
          واژه‌بان هر واژه را درست پیش از فراموشی به شما نشان می‌دهد. روزی چند دقیقه کافی است؛ بقیه‌اش با برنامه‌ریز
          است.
        </p>
        <nav aria-label="فهرست راهنما" className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <ul className="flex gap-2 pb-1 md:flex-wrap">
            {SECTIONS.map((s, i) => (
              <li key={s.id} className="shrink-0">
                <a
                  href={`#${s.id}`}
                  className="flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-ink-muted transition-colors duration-(--dur-press) hover:border-tile hover:text-ink"
                >
                  <span className="text-caption tabular-nums">{new Intl.NumberFormat("fa-IR").format(i + 1)}</span>
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <Section id="method" n={1} title="روش واژه‌بان: مرور درست پیش از فراموشی">
        <p>
          هر چیزی که یاد می‌گیریم، کم‌کم فراموش می‌شود. اما اگر درست وقتی که در آستانه‌ی فراموشی است دوباره مرورش کنیم،
          حافظه قوی‌تر می‌شود و دفعه‌ی بعد دیرتر فراموش می‌شود. واژه‌بان برای هر واژه، جداگانه حساب می‌کند که کی به این
          نقطه می‌رسد (با الگوریتم <bdi lang="en">FSRS</bdi>) و همان روز آن را برایتان می‌آورد.
        </p>
        <figure className="flex flex-col gap-2">
          <MemoryCurve className="h-auto w-full max-w-md" />
          <figcaption className="text-caption text-ink-muted">
            یادآوری با زمان پایین می‌آید؛ هر مرور (نقطه‌ی زعفرانی) آن را بالا می‌برد و شیب بعدی را ملایم‌تر می‌کند.
          </figcaption>
        </figure>
        <p>
          نتیجه: به جای مرورِ همه‌چیز هر روز، فقط همان چند واژه‌ای را می‌بینید که امروز به مرور نیاز دارند.
        </p>
      </Section>

      <Section id="start" n={2} title="شروع: سطح‌سنجی و انتخاب بانک">
        <Steps
          items={[
            <>
              <strong className="font-semibold">آزمون تعیین سطح (اختیاری، حدود ۴ دقیقه).</strong> اول به چند واژه
              «می‌شناسم» یا «نمی‌شناسم» می‌گویید (بعضی‌شان ساختگی‌اند تا حدس‌زدن معلوم شود)، بعد چند پرسش چهارگزینه‌ای.
              نتیجه، تخمینی از اندازه‌ی واژگان شماست و واژه‌هایی که می‌دانید، گاه‌به‌گاه برای اطمینان پرسیده می‌شوند.
            </>,
            <>
              <strong className="font-semibold">انتخاب بانک واژه.</strong> «خودکار» واژه‌ها را به ترتیب کاربرد، درست
              بالاتر از سطح شما می‌آورد. یا بانک <bdi>۵۰۴</bdi> (۴۲ درس) یا <bdi lang="en">NGSL</bdi> (پرکاربردترین
              واژه‌های انگلیسی، در ۷ سطح) را انتخاب کنید.
            </>,
            <>
              <strong className="font-semibold">هدف روزانه.</strong> چند واژه‌ی نو در روز: ۵، ۱۰ یا ۲۰. مرور
              واژه‌های قبلی جدا حساب می‌شود. کم شروع کنید؛ مرورها با هر واژه‌ی نو بیشتر می‌شوند.
            </>,
          ]}
        />
        <Link href="/placement" className={buttonClass("secondary", "md", "self-start")}>
          آزمون تعیین سطح
        </Link>
      </Section>

      <Section id="study" n={3} title="مرور روزانه">
        <p>
          در بخش «مرور» اول کارت‌های سررسیده می‌آیند، بعد واژه‌های نوِ امروز. روی هر کارت فقط واژه‌ی انگلیسی را
          می‌بینید: <strong className="font-semibold">اول سعی کنید معنی را به یاد بیاورید</strong>، بعد «نمایش پاسخ» را
          بزنید. پشت کارت معنی‌ها، تعریف، مثال، هم‌خانواده‌ها، نمودار حافظه‌ی همان واژه و نمونه‌هایش در فیلم‌ها آمده است.
        </p>
        <p>بعد صادقانه بگویید چقدر خوب یادتان بود. زیر هر دکمه نوشته شده که کارت کی برمی‌گردد:</p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {RATINGS.map((r) => (
            <li key={r.label} className="flex items-start gap-3 rounded-control border border-line bg-paper/60 p-3">
              <span className={`flex min-h-10 min-w-16 shrink-0 items-center justify-center rounded-control border font-medium ${r.tone}`}>
                {r.label}
              </span>
              <span className="text-ink-muted">{r.text}</span>
            </li>
          ))}
        </ul>
        <p>
          <strong className="font-semibold">بیشتر از هدف روزانه؟</strong> وقتی واژه‌های نوِ امروز تمام شد، واژه‌بان
          می‌پرسد که می‌خواهید واژه‌ی بیشتری یاد بگیرید یا نه: یکی، پنج تا یا ده تا. از صفحه‌ی «امروز» هم با «یادگیری
          واژه‌های بیشتر» به همین‌جا می‌رسید.
        </p>
        <Tip>
          اگر چیزی را حدس زدید و درست بود، «سخت» بزنید نه «خوب». برنامه‌ریز با پاسخ‌های صادقانه بهتر کار می‌کند.
        </Tip>
      </Section>

      <Section id="words" n={4} title="واژه‌ها">
        <p>
          <strong className="font-semibold">واژه‌های من</strong> همه‌ی واژه‌هایی است که شروع کرده‌اید، با رنگ وضعیت،
          درصد یادآوریِ امروز و زمان مرور بعدی. جست‌وجو هم با واژه‌ی انگلیسی کار می‌کند و هم با معنی فارسی. بر اساس
          وضعیت (مرور امروز، در حال یادگیری، آموخته، تثبیت‌شده) فیلتر کنید یا «ضعیف‌ترین»ها را اول ببینید.
        </p>
        <p>
          <strong className="font-semibold">بانک‌های واژه</strong> هر درسِ <bdi>۵۰۴</bdi> یا هر سطحِ{" "}
          <bdi lang="en">NGSL</bdi> را با وضعیت تک‌تک واژه‌ها نشان می‌دهد. با «یادگیری از این درس» واژه‌های نوِ بعدی از
          همان درس می‌آیند. روی هر واژه بزنید تا کارت کاملش باز شود.
        </p>
      </Section>

      <Section id="exam" n={5} title="آزمون">
        <p>
          در «آزمون» خودتان را با واژه‌هایی که یاد گرفته‌اید محک می‌زنید. انتخاب کنید از کدام واژه‌ها (همه، ضعیف‌ترها،
          تازه‌ها)، چه نوع پرسشی و چند پرسش:
        </p>
        <ul className="flex list-disc flex-col gap-1 ps-6 text-ink-muted marker:text-tile">
          <li>معنی فارسی: واژه را می‌بینید و معنی درست را انتخاب می‌کنید.</li>
          <li>واژه‌ی انگلیسی: معنی را می‌بینید و واژه را انتخاب می‌کنید.</li>
          <li>شنیداری: تلفظ را می‌شنوید و واژه را پیدا می‌کنید.</li>
          <li>جای خالی: در جمله‌ی مثال، واژه‌ی جاافتاده را انتخاب می‌کنید (برای واژه‌های ۵۰۴).</li>
          <li>املا: معنی را می‌بینید و واژه را می‌نویسید؛ یک حرف جابه‌جا در واژه‌های بلند پذیرفته می‌شود.</li>
        </ul>
        <p>
          هر پاسخ همان لحظه بررسی می‌شود. در پایان نمره، واژه‌های غلط و دو پیشنهاد می‌بینید: «افزودن به مرور امروز» و
          «آزمون دوباره از همین‌ها».
        </p>
        <Link href="/exam" className={buttonClass("secondary", "md", "self-start")}>
          رفتن به آزمون
        </Link>
      </Section>

      <Section id="memory" n={6} title="حافظه و صفحه‌ی امروز">
        <p>
          در «حافظه» هر واژه یک نقطه روی منحنی فراموشیِ خودش است: هر چه پایین‌تر، احتمال یادآوری کمتر. نوار زمان را به
          جلو بکشید تا ببینید بدون مرور، نقطه‌ها چطور پایین می‌روند؛ منحنی ابینگهاوس (۱۸۸۵) هم برای مقایسه هست.
        </p>
        <p>
          «امروز» کار امروز را نشان می‌دهد: کارت‌های سررسیده، واژه‌های نوِ باقی‌مانده، روزهای پیاپیِ مرور، اندازه‌ی
          واژگان و پیشرفت در هر بانک.
        </p>
      </Section>

      <Section id="keys" n={7} title="میان‌برهای صفحه‌کلید">
        {/* Focusable, so keyboard users can scroll the table on narrow screens. */}
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="جدول میان‌برها">
          <table className="w-full min-w-[28rem] border-collapse text-start">
            <thead>
              <tr className="border-b border-line text-caption text-ink-muted">
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  کلید
                </th>
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  کجا
                </th>
                <th scope="col" className="py-2 text-start font-medium">
                  کار
                </th>
              </tr>
            </thead>
            <tbody>
              {KEYS.map((k) => (
                <tr key={`${k.where}-${k.what}`} className="border-b border-line/60">
                  <td className="py-2 pe-4">
                    <span className="flex flex-wrap gap-1">
                      {k.keys.map((key) => (
                        <Kbd key={key}>{key}</Kbd>
                      ))}
                    </span>
                  </td>
                  <td className="py-2 pe-4 text-ink-muted">{k.where}</td>
                  <td className="py-2">{k.what}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="faq" n={8} title="پرسش‌های رایج">
        <div className="flex flex-col divide-y divide-line">
          {FAQ.map((f) => (
            <details key={f.q} className="group py-1">
              <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3 font-medium">
                {f.q}
                <span aria-hidden="true" className="text-ink-muted transition-transform duration-(--dur-ui) group-open:rotate-180">
                  ▾
                </span>
              </summary>
              <p className="pb-3 text-ink-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </Section>

      <div className="flex flex-wrap gap-3">
        <Link href="/study" className={buttonClass("primary", "lg")}>
          شروع مرور
        </Link>
        <Link href="/dashboard" className={buttonClass("ghost", "lg")}>
          برگشت به امروز
        </Link>
      </div>
    </article>
  );
}

function Section({ id, n, title, children }: { id: string; n: number; title: string; children: React.ReactNode }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="flex scroll-mt-20 flex-col gap-4 rounded-card border border-line bg-surface p-5 md:p-7"
    >
      <h2 id={`${id}-title`} className="flex items-baseline gap-3 text-h3 font-semibold">
        <span className="text-lead text-tile tabular-nums" aria-hidden="true">
          {new Intl.NumberFormat("fa-IR").format(n)}
        </span>
        {title}
      </h2>
      <div className="flex max-w-[68ch] flex-col gap-4">{children}</div>
    </section>
  );
}

function Steps({ items }: { items: React.ReactNode[] }) {
  return (
    <ol className="flex flex-col gap-3">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3">
          <span
            aria-hidden="true"
            className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-full bg-tile-soft text-caption font-semibold text-tile"
          >
            {new Intl.NumberFormat("fa-IR").format(i + 1)}
          </span>
          <p>{item}</p>
        </li>
      ))}
    </ol>
  );
}

function Tip({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-3 rounded-control border-s-2 border-saffron bg-saffron/10 px-4 py-3">
      <span aria-hidden="true" className="mt-2.5 size-2 shrink-0 rounded-full bg-saffron" />
      <span>{children}</span>
    </p>
  );
}

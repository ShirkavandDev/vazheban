import { Logo } from "@/components/logo";
import { MemoryCurve } from "@/components/memory-curve";

/** Phones: brand strip above the form. md+: form at inline-start, brand pane at inline-end. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="flex flex-col gap-3 border-b border-line px-4 pt-5 pb-4 md:order-last md:justify-center md:gap-8 md:border-s md:border-b-0 md:bg-surface md:px-12 lg:px-16">
        <Logo size={28} />
        <p className="text-lead font-semibold md:text-h1">هر واژه، درست پیش از فراموشی</p>
        <MemoryCurve
          className="h-auto w-full max-w-xl max-md:max-h-24"
          label="منحنی فراموشی: هر مرور، درست پیش از فراموشی، یادآوری را دوباره بالا می‌برد."
        />
        <p className="hidden max-w-[48ch] text-ink-muted md:block">
          واژه‌بان برای هر واژه حساب می‌کند کِی در آستانه‌ی فراموشی است و همان روز آن را برای مرور
          می‌آورد. روزی چند دقیقه کافی است.
        </p>
      </aside>
      <main className="flex justify-center px-4 py-8 md:items-center md:px-12">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}

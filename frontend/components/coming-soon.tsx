import { MemoryCurve } from "./memory-curve";

/** Placeholder for screens built in later sessions: says what will be here, nothing more. */
export function ComingSoon({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-h2 font-semibold">{title}</h1>
      <div className="rounded-card border border-line bg-surface p-6">
        <p className="max-w-[60ch] text-ink-muted">{children}</p>
        <MemoryCurve className="mt-6 h-auto w-full max-w-md" />
      </div>
    </section>
  );
}

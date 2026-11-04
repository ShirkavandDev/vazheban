import type { Metadata } from "next";
import Link from "next/link";

import { Logo } from "@/components/logo";
import { PlacementExam } from "@/components/placement/exam";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata: Metadata = { title: "آزمون تعیین سطح" };

/**
 * Public (proxy.ts skips it): guests take the exam before signing up. A focused frame without
 * the app navigation; the API tells guests and users apart by the session cookie.
 */
export default function PlacementPage() {
  return (
    <div className="min-h-dvh">
      <header className="flex h-14 items-center justify-between border-b border-line px-4 md:px-8">
        <Link href="/" aria-label="واژه‌بان، صفحه‌ی اصلی" className="flex min-h-11 items-center">
          <Logo size={26} />
        </Link>
        <ThemeToggle />
      </header>
      <main className="mx-auto w-full max-w-xl px-4">
        <PlacementExam />
      </main>
    </div>
  );
}

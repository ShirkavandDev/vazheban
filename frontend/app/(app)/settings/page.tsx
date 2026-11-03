import type { Metadata } from "next";

import { SettingsForm } from "@/components/settings-form";

export const metadata: Metadata = { title: "تنظیمات" };

export default function SettingsPage() {
  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-h2 font-bold">تنظیمات</h1>
      <SettingsForm />
    </section>
  );
}

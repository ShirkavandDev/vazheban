import type { Metadata } from "next";

import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "واژه‌ها" };

export default function WordsPage() {
  return (
    <ComingSoon title="واژه‌ها">
      فهرست واژه‌های بانک ۵۰۴ و <bdi>NGSL</bdi> اینجا می‌آید، با وضعیت هر واژه برای شما.
    </ComingSoon>
  );
}

import type { Metadata } from "next";

import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "مرور" };

export default function StudyPage() {
  return (
    <ComingSoon title="مرور">
      کارت‌های امروز یکی‌یکی اینجا می‌آیند: واژه را ببینید، معنی را به یاد بیاورید و بگویید چقدر
      خوب یادتان بود.
    </ComingSoon>
  );
}

import type { Metadata } from "next";

import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "حافظه" };

export default function MemoryPage() {
  return (
    <ComingSoon title="حافظه">
      اینجا می‌بینید هر واژه چقدر در ذهنتان مانده و کدام‌ها به‌زودی به مرور نیاز دارند.
    </ComingSoon>
  );
}

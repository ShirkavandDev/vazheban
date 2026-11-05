import type { Metadata } from "next";

import { ExamPage } from "@/components/exam/exam-page";
import { EarlyApi } from "@/lib/preload-api";

export const metadata: Metadata = { title: "آزمون" };

export default function Page() {
  return (
    <>
      <EarlyApi paths={["/exams"]} />
      <ExamPage />
    </>
  );
}

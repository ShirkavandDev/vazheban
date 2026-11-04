import type { Metadata } from "next";

import { StudyPage } from "@/components/study/study-page";
import { EarlyApi } from "@/lib/preload-api";

export const metadata: Metadata = { title: "مرور" };

export default function Page() {
  return (
    <>
      <EarlyApi paths={["/study/queue"]} />
      <StudyPage />
    </>
  );
}

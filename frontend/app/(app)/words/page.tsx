import type { Metadata } from "next";

import { WordsPage } from "@/components/words/words-page";
import { EarlyApi } from "@/lib/preload-api";

export const metadata: Metadata = { title: "واژه‌ها" };

export default function Page() {
  return (
    <>
      <EarlyApi paths={["/me/words"]} />
      <WordsPage />
    </>
  );
}

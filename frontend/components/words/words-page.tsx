"use client";

import { useId, useRef, useState } from "react";

import { formatNumber } from "@/lib/fa";
import { useMyWords } from "@/lib/words-api";

import { CardDrawer, type DrawerCard } from "../memory/card-drawer";
import { BankBrowser } from "./bank-browser";
import { MyWords } from "./my-words";

type Tab = "mine" | "banks";

const TABS: { id: Tab; label: string }[] = [
  { id: "mine", label: "واژه‌های من" },
  { id: "banks", label: "بانک‌های واژه" },
];

/** /words: the learner's own words (filter, search, sort) and the banks with each word's status. */
export function WordsPage() {
  const [tab, setTab] = useState<Tab>("mine");
  const [open, setOpen] = useState<DrawerCard | null>(null);
  const words = useMyWords();
  const ids = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const all = words.data ?? [];
  const learned = all.filter((w) => w.maturity !== "learning").length;
  const mastered = all.filter((w) => w.maturity === "mastered").length;

  // Arrow keys move between tabs; in RTL the next tab is to the left.
  function onTabKey(event: React.KeyboardEvent, index: number) {
    const rtl = document.documentElement.dir !== "ltr";
    const forward = event.key === (rtl ? "ArrowLeft" : "ArrowRight");
    const back = event.key === (rtl ? "ArrowRight" : "ArrowLeft");
    if (!forward && !back) return;
    event.preventDefault();
    const next = (index + (forward ? 1 : -1) + TABS.length) % TABS.length;
    setTab(TABS[next].id);
    tabs.current[next]?.focus();
  }

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-h2 font-semibold">واژه‌ها</h1>
        <p className="min-h-[1.9em] text-ink-muted">
          {words.data &&
            (all.length > 0
              ? `${formatNumber(all.length)} واژه در دست یادگیری · ${formatNumber(learned)} آموخته · ${formatNumber(mastered)} تثبیت‌شده`
              : "هنوز واژه‌ای شروع نکرده‌اید.")}
        </p>
      </div>

      <div role="tablist" aria-label="بخش‌های واژه‌ها" className="flex gap-1 border-b border-line">
        {TABS.map(({ id, label }, i) => (
          <button
            key={id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${ids}-tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`${ids}-panel`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={(e) => onTabKey(e, i)}
            className="-mb-px min-h-11 border-b-2 border-transparent px-3 text-ink-muted transition-colors duration-(--dur-press) hover:text-ink aria-selected:border-tile aria-selected:font-medium aria-selected:text-ink"
          >
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`${ids}-panel`} aria-labelledby={`${ids}-tab-${tab}`}>
        {tab === "mine" ? (
          <MyWords query={words} onOpen={setOpen} />
        ) : (
          <BankBrowser mine={words.data} onOpen={setOpen} />
        )}
      </div>

      <CardDrawer key={open?.word_id} point={open} onClose={() => setOpen(null)} initialTab="word" />
    </section>
  );
}

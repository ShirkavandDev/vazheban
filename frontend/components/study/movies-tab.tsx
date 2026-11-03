"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { playPhraseUrl, yarnUrl } from "@/lib/study";
import { loadYouglish, type YGWidget } from "@/lib/youglish";

import { buttonClass } from "../button";

type Accent = "" | "us" | "uk";
// "stalled": the widget loaded but its YouTube player never got ready (YouTube filtered).
type Status = "loading" | "ready" | "empty" | "stalled" | "failed";

const PLAYER_TIMEOUT_MS = 10_000;

const ACCENTS: { value: Accent; label: string }[] = [
  { value: "", label: "همه" },
  { value: "us", label: "آمریکایی" },
  { value: "uk", label: "بریتانیایی" },
];

const ACCENT_KEY = "vb_yg_accent";

function readAccent(): Accent {
  try {
    const value = localStorage.getItem(ACCENT_KEY);
    return value === "us" || value === "uk" ? value : "";
  } catch {
    return "";
  }
}

/** The theme's colours for the widget, which can't read our CSS variables itself. */
function themeColors() {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim();
  return {
    backgroundColor: v("--surface"),
    panelsBackgroundColor: v("--paper"),
    titleColor: v("--ink-muted"),
    textColor: v("--ink-muted"),
    captionColor: v("--ink"),
    linkColor: v("--tile"),
    queryColor: v("--saffron-ink"),
    keywordColor: v("--saffron-ink"),
    markerColor: v("--saffron"),
  };
}

/**
 * F7: real people saying the word. The YouGlish script is requested only when this tab
 * mounts (the tab is opened). The deep links work even when YouTube is filtered.
 */
export function MoviesTab({ lemma }: { lemma: string }) {
  const id = `yg-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const widget = useRef<YGWidget | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [accent, setAccent] = useState<Accent>(readAccent);

  useEffect(() => {
    let cancelled = false;
    let playerReady = false;
    let stallTimer: ReturnType<typeof setTimeout> | undefined;
    const ready = () => {
      playerReady = true;
      clearTimeout(stallTimer);
      if (!cancelled) setStatus((s) => (s === "stalled" ? "ready" : s));
    };
    loadYouglish()
      .then((YG) => {
        if (cancelled) return;
        widget.current = new YG.Widget(id, {
          components: 8 + 16 + 64, // caption, speed, control buttons
          autoStart: 1,
          captionSize: 18,
          ...themeColors(),
          events: {
            onFetchDone: (event) => {
              if (cancelled) return;
              const found = event.totalResult > 0;
              setStatus(found ? (playerReady ? "ready" : "loading") : "empty");
              if (found && !playerReady) {
                clearTimeout(stallTimer);
                stallTimer = setTimeout(() => !cancelled && !playerReady && setStatus("stalled"), PLAYER_TIMEOUT_MS);
              }
            },
            onPlayerReady: ready,
            onVideoChange: ready,
            onError: () => !cancelled && setStatus("failed"),
          },
        });
        widget.current.fetch(lemma, "english", readAccent() || undefined);
      })
      .catch(() => !cancelled && setStatus("failed"));
    return () => {
      cancelled = true;
      clearTimeout(stallTimer);
    };
  }, [id, lemma]);

  // YouGlish's close() finds its container by id, so it has to run while the card is still in
  // the page: layout-effect cleanups run before React removes the DOM, passive ones after. A
  // throw from the widget must never reach React, which would swap the page for its error screen.
  useLayoutEffect(
    () => () => {
      try {
        widget.current?.close();
      } catch {}
      widget.current = null;
    },
    [id, lemma],
  );

  function pickAccent(value: Accent) {
    setAccent(value);
    try {
      localStorage.setItem(ACCENT_KEY, value);
    } catch {}
    if (widget.current) {
      setStatus("loading");
      widget.current.fetch(lemma, "english", value || undefined);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {status !== "failed" && (
        <div role="radiogroup" aria-label="لهجه" className="flex flex-wrap items-center gap-2">
          <span className="text-caption text-ink-muted">لهجه:</span>
          {ACCENTS.map(({ value, label }) => (
            <button
              key={value || "all"}
              type="button"
              role="radio"
              aria-checked={accent === value}
              onClick={() => pickAccent(value)}
              className="min-h-11 rounded-full border border-line px-4 text-caption transition-colors duration-(--dur-press) hover:border-ink-muted aria-checked:border-tile aria-checked:bg-tile-soft aria-checked:text-ink"
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div aria-live="polite" className="empty:hidden">
        {status === "loading" && <p className="text-ink-muted">در حال آوردن ویدیوها…</p>}
        {status === "empty" && <p className="text-ink-muted">ویدیویی برای این واژه پیدا نشد.</p>}
        {(status === "failed" || status === "stalled") && (
          <p className="rounded-card border border-line bg-paper px-4 py-3 text-ink-muted">
            ویدیوهای <bdi lang="en">YouGlish</bdi> باز نشد. این ویدیوها از یوتیوب می‌آیند و بدون
            دسترسی به یوتیوب پخش نمی‌شوند. پیوندهای زیر را امتحان کنید.
          </p>
        )}
      </div>

      {/* LTR so the widget's own controls keep their layout */}
      <div dir="ltr" className={status === "failed" ? "hidden" : "min-h-0 overflow-hidden rounded-control"}>
        <div id={id} />
      </div>

      {status !== "failed" && (
        <p className="text-caption text-ink-muted">
          <a
            href={`https://youglish.com/pronounce/${encodeURIComponent(lemma)}/english`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-tile underline underline-offset-4"
          >
            <bdi lang="en">Powered by YouGlish</bdi>
          </a>
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <a href={playPhraseUrl(lemma)} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}>
          جست‌وجو در <bdi lang="en">PlayPhrase</bdi>
        </a>
        <a href={yarnUrl(lemma)} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}>
          جست‌وجو در <bdi lang="en">Yarn</bdi>
        </a>
      </div>
    </div>
  );
}

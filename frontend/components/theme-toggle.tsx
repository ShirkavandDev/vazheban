"use client";

import { useSaveTheme } from "@/lib/auth";
import { applyTheme, nextTheme, themeLabel, useTheme } from "@/lib/theme";

import { ThemeIcon } from "./icons";

/** Cycles system → light → dark. Applies at once; saves to the account when `save` is set. */
export function ThemeToggle({ save = false, className = "" }: { save?: boolean; className?: string }) {
  const theme = useTheme();
  const saveTheme = useSaveTheme();
  const label = themeLabel[theme];

  return (
    <button
      type="button"
      onClick={() => {
        const next = nextTheme[theme];
        applyTheme(next);
        if (save) saveTheme.mutate(next);
      }}
      aria-label={`${label}. برای تغییر بزنید.`}
      title={label}
      className={`flex size-11 items-center justify-center rounded-full text-ink-muted transition-colors duration-(--dur-press) hover:bg-tile-soft hover:text-ink ${className}`}
    >
      <ThemeIcon className={theme === "system" ? "opacity-60" : theme === "dark" ? "-scale-x-100" : ""} />
    </button>
  );
}

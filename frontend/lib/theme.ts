"use client";

import { useSyncExternalStore } from "react";

import type { Theme } from "@/lib/api/client";

import { THEME_KEY } from "./theme-boot";

const listeners = new Set<() => void>();

function read(): Theme {
  const value = document.documentElement.dataset.theme;
  return value === "light" || value === "dark" ? value : "system";
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;
  try {
    if (theme === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    // private mode: the theme still applies for this page view
  }
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, read, () => "system");
}

export const nextTheme: Record<Theme, Theme> = { system: "light", light: "dark", dark: "system" };
export const themeLabel: Record<Theme, string> = {
  system: "پوسته: هماهنگ با دستگاه",
  light: "پوسته: روشن",
  dark: "پوسته: تیره",
};

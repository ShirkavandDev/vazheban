"use client";

import { useHydrated } from "./query";

/**
 * Early API GETs (S9). On slow 4G the study card and dashboard waited ~3 s for the JS to load
 * and hydrate before asking for their data. This inline script starts those GETs while the HTML
 * is still parsing; `takeEarly` (used by the API client) hands each response to the first
 * matching request and then forgets it.
 *
 * Not <link rel="preload">: a preload inserted by a client-side navigation could sit unused and
 * later answer a refetch with stale data (e.g. the queue from before onboarding). An inline
 * script only runs on a full page load, and entries expire after EARLY_TTL_MS.
 */
const EARLY_TTL_MS = 10_000;

type Early = Record<string, { at: number; response: Promise<Response> }>;
declare global {
  interface Window {
    __vbEarly?: Early;
  }
}

/**
 * Start these GETs (paths under /api) from the HTML. Only server HTML carries the script: after a
 * client-side navigation it would never run, and React warns about creating a <script>.
 */
export function EarlyApi({ paths }: { paths: string[] }) {
  const hydrated = useHydrated();
  if (hydrated) return null;
  const urls = JSON.stringify(paths.map((p) => `/api${p}`));
  const code = `(function(e){${urls}.forEach(function(u){e[u]={at:performance.now(),response:fetch(u,{credentials:"same-origin"})}})})(window.__vbEarly=window.__vbEarly||{})`;
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}

/** The early response for this GET, once; otherwise undefined. */
export function takeEarly(request: Request): Promise<Response> | undefined {
  if (typeof window === "undefined" || !window.__vbEarly || request.method !== "GET") return undefined;
  const url = new URL(request.url);
  const key = url.pathname + url.search;
  const entry = window.__vbEarly[key];
  if (!entry) return undefined;
  delete window.__vbEarly[key];
  return performance.now() - entry.at < EARLY_TTL_MS ? entry.response : undefined;
}

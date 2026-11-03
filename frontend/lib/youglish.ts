/**
 * YouGlish widget JS API (https://youglish.com/api/doc/js-api), loaded on demand: only when
 * the «در فیلم‌ها» tab is opened. YouTube is filtered in Iran without a VPN, so a load that
 * fails or hangs rejects and the tab shows a note instead; a later open tries again.
 */
export type YGWidget = {
  fetch(query: string, lang: string, accent?: string): void;
  close(): void;
};

type YGEvents = {
  onFetchDone?: (event: { totalResult: number }) => void;
  onError?: (event: { code: number }) => void;
  onPlayerReady?: () => void;
  onVideoChange?: () => void;
};

export type YGApi = {
  Widget: new (
    id: string,
    options: Record<string, string | number | YGEvents> & { events?: YGEvents },
  ) => YGWidget;
};

declare global {
  interface Window {
    YG?: YGApi;
    onYouglishAPIReady?: () => void;
  }
}

const SRC = "https://youglish.com/public/emb/widget.js";
const TIMEOUT_MS = 12_000;

let loading: Promise<YGApi> | null = null;

export function loadYouglish(): Promise<YGApi> {
  if (window.YG?.Widget) return Promise.resolve(window.YG);
  if (loading) return loading;

  loading = new Promise<YGApi>((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      clearTimeout(timer);
      script.remove();
      loading = null;
      reject(new Error("youglish_unavailable"));
    };
    const timer = setTimeout(fail, TIMEOUT_MS);
    window.onYouglishAPIReady = () => {
      clearTimeout(timer);
      if (window.YG?.Widget) resolve(window.YG);
      else fail();
    };
    script.src = SRC;
    script.async = true;
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return loading;
}

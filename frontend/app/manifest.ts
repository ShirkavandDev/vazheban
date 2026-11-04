import type { MetadataRoute } from "next";

/** F15: installable PWA (manifest + icons only; no service worker, the app needs the API anyway). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "واژه‌بان",
    short_name: "واژه‌بان",
    description: "هر واژه، درست پیش از فراموشی. واژه‌های انگلیسی را با مرور فاصله‌دار یاد بگیرید.",
    lang: "fa",
    dir: "rtl",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#f2eee2",
    theme_color: "#f2eee2",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

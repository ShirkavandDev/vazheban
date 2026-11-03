import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";

import { themeBootScript } from "@/lib/theme-boot";

import "./globals.css";
import { Providers } from "./providers";

// Fonts are committed under app/fonts (OFL) so builds never reach Google, including on the VPS.
const vazirArabic = localFont({
  src: "./fonts/vazirmatn-arabic-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-vazir-ar",
  display: "swap",
});
const vazirLatin = localFont({
  src: "./fonts/vazirmatn-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-vazir-la",
  display: "swap",
});
const gentium = localFont({
  src: [
    { path: "./fonts/gentium-book-plus-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/gentium-book-plus-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-gentium",
  display: "swap",
  preload: false,
  adjustFontFallback: "Times New Roman",
});
const gentiumExt = localFont({
  src: [
    { path: "./fonts/gentium-book-plus-latin-ext-400-normal.woff2", weight: "400" },
    { path: "./fonts/gentium-book-plus-latin-ext-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-gentium-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: { default: "واژه‌بان", template: "%s | واژه‌بان" },
  description: "هر واژه، درست پیش از فراموشی. واژه‌های انگلیسی را با مرور فاصله‌دار یاد بگیرید.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2eee2" },
    { media: "(prefers-color-scheme: dark)", color: "#10181c" },
  ],
  viewportFit: "cover",
};

const fontVars = [vazirArabic, vazirLatin, gentium, gentiumExt].map((f) => f.variable).join(" ");

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // data-theme is set by the boot script before hydration, hence suppressHydrationWarning
    <html lang="fa" dir="rtl" className={fontVars} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

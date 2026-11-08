import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

/** Same tokens as frontend/app/globals.css. */
export const LIGHT = {
  paper: "#f2eee2",
  surface: "#faf8f1",
  ink: "#1c2330",
  inkMuted: "#59606d",
  line: "#d8d0bd",
  tile: "#0b6e6e",
  tileSoft: "#d5ebe7",
  saffron: "#e2a325",
  saffronInk: "#8a5a00",
  pomegranate: "#b0362b",
};
export const DARK: typeof LIGHT = {
  paper: "#10181c",
  surface: "#172227",
  ink: "#e9e3d3",
  inkMuted: "#a1a9ae",
  line: "#2a373d",
  tile: "#4fc4ba",
  tileSoft: "#173a3a",
  saffron: "#f0b43c",
  saffronInk: "#f3c766",
  pomegranate: "#ec7b6e",
};
export const C = LIGHT;
export const DEVICE = "#1c2330";

// The app's fonts (frontend/app/fonts, OFL). Arabic and Latin subsets are separate families
// so each script gets its own file, like the app.
export const FA = "VazirAr, VazirLa, sans-serif";
export const EN = "Gentium, GentiumExt, Georgia, serif";

const fonts: [string, string, string?][] = [
  ["VazirAr", "fonts/vazirmatn-arabic-wght-normal.woff2", "100 900"],
  ["VazirLa", "fonts/vazirmatn-latin-wght-normal.woff2", "100 900"],
  ["Gentium", "fonts/gentium-book-plus-latin-400-normal.woff2"],
  ["GentiumExt", "fonts/gentium-book-plus-latin-ext-400-normal.woff2"],
];
for (const [family, file, weight] of fonts) {
  loadFont({ family, url: staticFile(file), weight });
}

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
/** 3000 → «۳٬۰۰۰» */
export const faNum = (n: number): string =>
  Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, "٬")
    .replace(/\d/g, (d) => FA_DIGITS[Number(d)]);

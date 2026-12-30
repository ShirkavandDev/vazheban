// Local renders (run on the PC, not the VPS).
//   node scripts/render.mjs stills [--track 1|2|3] [--at 0.7[,0.9]] [--scene cards,memory] → out/stills/…png
//   node scripts/render.mjs video  [--track 1|2|3]              → out/vazheban-track<N>.mp4
// --site <url> sets the address + QR code of the last scene (or PROMO_SITE_URL).
import { bundle } from "@remotion/bundler";
import {
  renderMedia,
  renderStill,
  selectComposition,
} from "@remotion/renderer";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [mode = "stills", ...rest] = process.argv.slice(2);
const arg = (name, def) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : def;
};
const tracks = arg("track") ? [Number(arg("track"))] : [1, 2, 3];
const siteUrl = arg(
  "site",
  process.env.PROMO_SITE_URL ?? "http://vazhebaan.ir/",
);

const serveUrl = await bundle({ entryPoint: path.join(root, "src/index.ts") });
mkdirSync(path.join(root, "out/stills"), { recursive: true });

for (const track of tracks) {
  const inputProps = { track, siteUrl };
  const port = 3170; // 3000 is usually the app's Next.js server
  const composition = await selectComposition({
    serveUrl,
    id: "Promo",
    inputProps,
    port,
  });
  const tl = composition.props.timeline;
  console.log(
    `track ${track}: ${(tl.totalFrames / 30).toFixed(2)} s; scenes`,
    tl.scenes
      .map(
        (s) => `${s.id} ${(s.from / 30).toFixed(2)}+${(s.dur / 30).toFixed(2)}`,
      )
      .join(" | "),
  );
  if (mode === "stills") {
    const only = arg("scene")?.split(",");
    const ats = String(arg("at", "0.7")).split(",").map(Number);
    for (const [i, s] of tl.scenes.entries()) {
      if (only && !only.includes(s.id)) continue;
      for (const f of ats) {
        const frame = s.from + Math.floor(s.dur * f);
        const suffix = ats.length > 1 ? `-${f}` : "";
        const output = path.join(
          root,
          `out/stills/track${track}-${i + 1}-${s.id}${suffix}.png`,
        );
        await renderStill({
          serveUrl,
          composition,
          inputProps,
          frame,
          output,
          port,
        });
        console.log("  still", path.relative(root, output), "frame", frame);
      }
    }
  } else {
    const output = path.join(root, `out/vazheban-track${track}.mp4`);
    let last = -1;
    await renderMedia({
      serveUrl,
      composition,
      inputProps,
      port,
      codec: "h264",
      crf: 18,
      audioCodec: "aac",
      outputLocation: output,
      onProgress: ({ progress }) => {
        const pct = Math.floor(progress * 10) * 10;
        if (pct !== last) {
          console.log(`  ${pct}%`);
          last = pct;
        }
      },
    });
    console.log("  wrote", path.relative(root, output));
  }
}

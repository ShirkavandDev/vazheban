import { config } from "@remotion/eslint-config-flat";

// capture/ runs in Node and passes functions to page.evaluate (browser globals).
const nodeAndPage = Object.fromEntries(
  ["Buffer", "console", "fetch", "process", "setTimeout", "addEventListener", "document", "innerHeight", "performance", "requestAnimationFrame", "window"].map((g) => [g, "readonly"]),
);

export default [...config, { files: ["capture/**/*.mjs", "scripts/**/*.mjs"], languageOptions: { globals: nodeAndPage } }];

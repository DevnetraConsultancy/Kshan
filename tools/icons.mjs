// Draws icons/icon*.png: white KS on black. Run: node tools/icons.mjs
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const out = fileURLToPath(new URL("../icons/", import.meta.url));
const browser = await chromium.launch();
const page = await browser.newPage();
for (const s of [16, 32, 48, 128]) {
  // Small sizes need larger, tighter letters to stay readable.
  const [font, gap, radius] = { 16: [0.66, -0.05, 0.2], 32: [0.58, -0.04, 0.23], 48: [0.55, -0.035, 0.24], 128: [0.53, -0.03, 0.25] }[s];
  await page.setViewportSize({ width: s, height: s });
  await page.setContent(`<body style="margin:0;background:transparent"><div style="width:${s}px;height:${s}px;border-radius:${radius * s}px;background:#000;display:grid;place-items:center">
    <span style="font:700 ${font * s}px/1 Inter,Arial;letter-spacing:${gap}em;margin-right:${gap}em;color:#fff">KS</span></div>`);
  await page.screenshot({ path: `${out}icon${s}.png`, omitBackground: true });
}
await browser.close();

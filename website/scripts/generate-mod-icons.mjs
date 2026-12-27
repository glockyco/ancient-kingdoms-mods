/**
 * Renders the Lucide icons that Pocket Compendium draws into the format its `Icons` class loads,
 * plus a PNG preview of each for review.
 *
 * Every icon is white on transparent, because the mod tints it with Unity's image colour, so only
 * the alpha channel is stored: 96x96 bytes, top row first, gzipped. The mod rebuilds white RGBA
 * and flips the rows for Unity.
 *
 * Output: `mods/PocketCompendium/Assets/Icons/<file>.alpha.gz` and `<file>.png`.
 *
 * Run: `pnpm --filter website gen:mod-icons`.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { Resvg } from "@resvg/resvg-js";

const SIZE = 96;
const STROKE_WIDTH = 2.2;

/** Lucide's former `navigation-2`, which newer versions no longer include. */
const ARROW = [["polygon", { points: "12 2 19 21 12 17 5 21 12 2" }]];

/** Output file name, Lucide icon name or shape, and whether the shape is filled instead of stroked. */
const ICONS = [
  ["check", "check"],
  ["circle-alert", "circle-exclamation-point"],
  ["circle-arrow-down", "circle-arrow-down"],
  ["circle-check", "circle-check"],
  ["book-open", "book-open"],
  ["code", "code"],
  ["coffee", "coffee"],
  ["chart-bar-big", "chart-bar-big"],
  ["dices", "dices"],
  ["chevrons-down-up", "chevrons-down-up"],
  ["chevrons-up-down", "chevrons-up-down"],
  ["eye", "eye"],
  ["eye-off", "eye-off"],
  ["external-link", "external-link"],
  ["globe", "globe"],
  ["hourglass", "hourglass"],
  ["info", "info"],
  ["layout-grid", "layout-grid"],
  ["layout-list", "layout-list"],
  ["lucide-lock", "lock"],
  ["lucide-lock-open", "lock-open"],
  ["message-circle", "message-circle"],
  ["moon", "moon"],
  ["arrow", ARROW, true],
  ["pin", "pin"],
  ["refresh-cw", "refresh-cw"],
  ["shield", "shield"],
  ["skull", "skull"],
  ["sparkles", "sparkles"],
  ["leaf", "leaf"],
  ["shopping-basket", "shopping-basket"],
  ["pickaxe", "pickaxe"],
  ["fish", "fish"],
  ["sliders-horizontal", "sliders-horizontal"],
  ["sun", "sun"],
  ["swords", "swords"],
  ["timer", "timer"],
  ["hammer", "hammer"],
  ["x", "x"],
];

const here = dirname(fileURLToPath(import.meta.url));
const iconsDir = resolve(here, "../node_modules/lucide/dist/esm/icons");
const outDir = resolve(here, "../../mods/PocketCompendium/Assets/Icons");

function attributes(node) {
  return Object.entries(node)
    .map(([key, value]) => `${key}="${value}"`)
    .join(" ");
}

async function svgFor(icon, filled) {
  const nodes = Array.isArray(icon)
    ? icon
    : (await import(`${iconsDir}/${icon}.mjs`)).default;
  const body = nodes
    .map(([tag, attrs]) => `<${tag} ${attributes(attrs)}/>`)
    .join("");
  const paint = filled
    ? `fill="#fff" stroke="#fff" stroke-width="${STROKE_WIDTH}" stroke-linejoin="round"`
    : `fill="none" stroke="#fff" stroke-width="${STROKE_WIDTH}" stroke-linecap="round" stroke-linejoin="round"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" ${paint}>${body}</svg>`;
}

// Every icon is rendered before the folder changes, so a missing one leaves the old files.
const files = new Map();
for (const [file, icon, filled = false] of ICONS) {
  const svg = await svgFor(icon, filled);
  const image = new Resvg(svg, {
    fitTo: { mode: "width", value: SIZE },
  }).render();
  if (image.width !== SIZE || image.height !== SIZE)
    throw new Error(
      `${file} rendered at ${image.width}x${image.height}, expected ${SIZE}x${SIZE}`,
    );

  // Only coverage matters for a white icon, and alpha is the same whether or not the renderer
  // premultiplied the colour channels.
  const source = image.pixels;
  const alpha = Buffer.alloc(SIZE * SIZE);
  for (let index = 0; index < SIZE * SIZE; index++)
    alpha[index] = source[index * 4 + 3];

  // Node's gzip header carries no timestamp, so a rerun writes identical files.
  files.set(`${file}.alpha.gz`, gzipSync(alpha, { level: 9 }));
  files.set(`${file}.png`, image.asPng());
}

// The folder holds only this script's output, so stale icons go.
mkdirSync(outDir, { recursive: true });
for (const file of readdirSync(outDir)) rmSync(resolve(outDir, file));
for (const [file, bytes] of files) writeFileSync(resolve(outDir, file), bytes);
console.log(`Rendered ${ICONS.length} icons into ${outDir}`);

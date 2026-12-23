import { readFileSync, readdirSync } from "node:fs";
import { join, sep } from "node:path";

// Reference components consume the palette. Alert owns its four state palettes.
// Charts, marker artwork and item quality have separate color contracts.
const reference =
  /^lib\/components\/(?:ui\/|(?:EntityLink|ItemLink|RoleBadges|VendorPrice|map\/MapItemLink)\.svelte$)/;
const palette =
  /\b(?:text|bg|border|ring|fill|stroke|outline|decoration)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/;
const literal =
  /#[\da-f]{3,4}(?:[\da-f]{2}){0,2}\b|\b(?:rgba?|hsla?|oklch|oklab)\(/i;
const generated =
  /\b(?:text|bg|border|ring|fill|stroke|outline|decoration)-(?:[\w]+-)*\$?\{/g;

export function violations(path, source) {
  const issues = [];
  function flag(index, message) {
    issues.push(
      path + ":" + source.slice(0, index).split("\n").length + " " + message,
    );
  }
  const smartQuote =
    /[\u2018\u2019\u201c\u201d]|&(?:[lr]d?quo|#(?:821[67]|822[01]|x201[89cd]));/gi;
  for (const match of source.matchAll(smartQuote)) {
    flag(match.index, "Use straight quotes and apostrophes.");
  }
  for (const match of source.matchAll(
    /\btext-xs\b|(?:\btext-\[|\bfont-size\s*:\s*)([\d.]+)(px|rem)\b/g,
  )) {
    if (!match[1] || Number(match[1]) * (match[2] === "rem" ? 16 : 1) < 14)
      flag(match.index, "Use at least text-sm for information.");
  }
  // Include anchors inside generated HTML such as NPC service descriptions.
  for (const match of source.matchAll(/<a\s[^>]*?\bclass=["']([^"']+)["']/g)) {
    const classes = match[1].split(/\s+/);
    if (
      classes.includes("hover:underline") &&
      classes.includes("text-blue-600")
    )
      flag(match.index, "Use reference-link for ordinary prose links.");
  }
  for (const match of source.matchAll(generated)) {
    // These classes are defined explicitly in app.css for all six qualities.
    if (
      /^(?:bg|text|border)-quality-(?:text-)?\$?\{$/.test(match[0]) &&
      [
        "routes/items/+page.svelte",
        "routes/items/[id]/+page.svelte",
        "lib/utils/format.ts",
      ].includes(path)
    )
      continue;
    flag(match.index, "Enumerate complete utility classes.");
  }
  if (reference.test(path)) {
    const color =
      literal.exec(source) ??
      (path === "lib/components/ui/alert/alert.svelte"
        ? null
        : palette.exec(source));
    if (color)
      flag(color.index, "Use a semantic role on shared reference surfaces.");
    // Native controls belong in their primitive or in specialized table,
    // command and pagination controls with their own keyboard contracts.
    const raw = /<(?:button|input)\b|\brole=["']button["']/.exec(source);
    if (
      raw &&
      !/^lib\/components\/ui\/(?:button|input|data-table|command|pagination)\//.test(
        path,
      )
    )
      flag(raw.index, "Use the shared control primitive.");
  }
  return issues;
}

if (import.meta.main) {
  for (const file of readdirSync("src", { recursive: true })) {
    if (!/\.(?:svelte|ts|css)$/.test(file) || /\.(?:test|spec)\.ts$/.test(file))
      continue;
    for (const issue of violations(
      file.split(sep).join("/"),
      readFileSync(join("src", file), "utf8"),
    )) {
      console.error(issue);
      process.exitCode = 1;
    }
  }
}

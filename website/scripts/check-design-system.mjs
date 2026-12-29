import { readFileSync, readdirSync } from "node:fs";
import { join, sep } from "node:path";
import { parse } from "svelte/compiler";

// Reference components consume the palette. Alert owns its four state palettes.
// Charts, marker artwork and item quality have separate color contracts.
const reference =
  /^lib\/components\/(?:ui\/|(?:EntityLink|ItemLink|RoleBadges|VendorPrice|map\/MapItemLink)\.svelte$)/;
const palette =
  /\b(?:text|bg|border|ring|fill|stroke|outline|decoration)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/;
// The state colors of app.css as the pair of palette classes that a role stands for.
const css = readFileSync(new URL("../src/app.css", import.meta.url), "utf8");
const roleColors = ["positive", "negative", "highlight"].map((role) => {
  const colors = [
    ...css.matchAll(
      new RegExp(`--${role}: var\\(--color-([a-z]+-\\d+)\\);`, "g"),
    ),
  ].map((match) => match[1]);
  if (colors.length !== 2)
    throw new Error(`app.css needs a light and a dark color for --${role}.`);
  const [light, dark] = colors;
  return { role, light: `text-${light}`, dark: `dark:text-${dark}` };
});
// These sets of colors tell kinds of things apart, so their members are not states.
const colorSets = new Set([
  "lib/virtues/display.ts",
  "routes/zones/+page.svelte",
]);
const literal =
  /#[\da-f]{3,4}(?:[\da-f]{2}){0,2}\b|\b(?:rgba?|hsla?|oklch|oklab)\(/i;
const generated =
  /\b(?:text|bg|border|ring|fill|stroke|outline|decoration)-(?:[\w]+-)*\$?\{/g;

// The symbols of the site's topics. Every other file names a topic, so that a symbol keeps one
// meaning. The magnifier is also the sign of a search field, and the picture card of a
// character keeps the stat symbols it shares with the game.
const topicSymbols = new Set(
  /import \{([^}]*)\} from "lucide";/
    .exec(
      readFileSync(
        new URL("../src/lib/icons/topics.ts", import.meta.url),
        "utf8",
      ),
    )[1]
    .split(/[\s,]+/)
    .filter((name) => /^[A-Z]\w*$/.test(name) && name !== "IconNode"),
);
const symbolOwners = new Set([
  "lib/icons/topics.ts",
  "lib/components/EntityCombatSummary.svelte",
]);
const pascalCase = (name) =>
  name.replace(/(?:^|-)(\w)/g, (_, letter) => letter.toUpperCase());

// Labels use title-style capitalization, see the player-first-writing skill.
const labelElements = new Set(
  "h1 h2 h3 h4 h5 h6 summary legend caption dt th label button option Button Card.Title Table.Head Tabs.Trigger SectionHeading FoldSummary".split(
    " ",
  ),
);
// Articles, conjunctions, prepositions of up to four letters and units.
const lowercaseWords = new Set(
  "a an the and but or nor for as at by from in into of off on onto over per than to up via vs with x yd".split(
    " ",
  ),
);

/**
 * The indexes of the words in a stretch of label text that should start with a capital.
 * Usernames and a "v" before a version number stay as they are.
 */
function uncapitalized(source, start, end) {
  return [...source.slice(start, end).matchAll(/&#?\w+;|[A-Za-z][\w'-]*/g)]
    .filter(
      ({ 0: word, index }) =>
        /^[a-z]/.test(word) &&
        !lowercaseWords.has(word) &&
        !word.includes("_") &&
        source[start + index + word.length] !== "{" &&
        !/[\w}']/.test(source[start + index - 1] ?? " "),
    )
    .map(({ index }) => start + index);
}

/** The uncapitalized words in the text that an expression in a label can show. */
function renderedText(source, node) {
  switch (node.type) {
    case "Literal":
      return typeof node.value === "string"
        ? uncapitalized(source, node.start + 1, node.end - 1)
        : [];
    case "TemplateLiteral":
      return [
        ...node.quasis.flatMap((part) =>
          uncapitalized(source, part.start, part.end),
        ),
        ...node.expressions.flatMap((part) => renderedText(source, part)),
      ];
    case "ConditionalExpression":
      return [node.consequent, node.alternate].flatMap((part) =>
        renderedText(source, part),
      );
    case "LogicalExpression":
    case "BinaryExpression":
      return node.operator === "&&"
        ? renderedText(source, node.right)
        : ["||", "??", "+"].includes(node.operator)
          ? [node.left, node.right].flatMap((part) =>
              renderedText(source, part),
            )
          : [];
    default:
      return [];
  }
}

/**
 * The words in labels, titles and standalone links that should start with a capital. Muted or hidden text
 * inside a label, such as a note, is a sentence.
 */
export function labelViolations(path, source) {
  const found = [
    ...source.matchAll(
      /\b(?:label|shortLabel|title|header|heading): "([A-Z][^"]*)"/g,
    ),
  ]
    .filter(({ 1: text }) => !/[.:]$/.test(text))
    .flatMap(({ 0: match, 1: text, index }) => {
      const end = index + match.length - 1;
      return uncapitalized(source, end - text.length, end);
    });
  function visit(node, inLabel, standalone = false) {
    if (Array.isArray(node)) {
      // A link with text beside it belongs to a sentence.
      const alone = !node.some(
        ({ type, data }) =>
          type === "ExpressionTag" || (type === "Text" && data.trim()),
      );
      for (const child of node)
        visit(
          child,
          inLabel,
          alone && /^\s*[A-Z]/.test(child.fragment?.nodes[0]?.data ?? ""),
        );
      return;
    }
    if (!node || typeof node !== "object") return;
    if (node.type === "ExpressionTag") {
      if (inLabel) found.push(...renderedText(source, node.expression));
      return;
    }
    if (node.type === "Text") {
      if (inLabel) found.push(...uncapitalized(source, node.start, node.end));
      return;
    }
    const note = node.attributes?.some(
      (attribute) =>
        attribute.name === "class" &&
        /\b(?:text-muted-foreground|sr-only)\b/.test(
          source.slice(attribute.start, attribute.end),
        ),
    );
    for (const attribute of node.type === "Component" ? node.attributes : [])
      if (/^(?:label|title|heading)$/.test(attribute.name))
        visit(attribute.value, true);
    const within =
      labelElements.has(node.name) ||
      (inLabel && !note) ||
      (node.name === "a" && standalone);
    for (const key of [
      "nodes",
      "fragment",
      "body",
      "consequent",
      "alternate",
      "fallback",
      "pending",
      "then",
      "catch",
    ])
      visit(node[key], within);
  }
  if (path.endsWith(".svelte"))
    visit(parse(source, { modern: true }).fragment, false);
  return [...new Set(found)].sort((a, b) => a - b);
}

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
  if (!symbolOwners.has(path))
    for (const match of source.matchAll(
      /from "@lucide\/svelte\/icons\/([\w-]+)"/g,
    ))
      if (match[1] !== "search" && topicSymbols.has(pascalCase(match[1])))
        flag(match.index, "Name a topic from lib/icons/topics.ts instead.");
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
  if (!colorSets.has(path))
    for (const match of source.matchAll(/(["'`])([^"'`]*)\1/g)) {
      const classes = match[2].split(/\s+/);
      // Text on a tint of its own is a badge, whose colors belong together.
      if (classes.some((name) => name.startsWith("bg-"))) continue;
      for (const { role, light, dark } of roleColors)
        if (classes.includes(light) && classes.includes(dark))
          flag(match.index, `Use text-${role} for this color.`);
    }
  for (const index of labelViolations(path, source))
    flag(
      index,
      `Capitalize "${/[\w'-]+/.exec(source.slice(index))[0]}" in this label.`,
    );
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

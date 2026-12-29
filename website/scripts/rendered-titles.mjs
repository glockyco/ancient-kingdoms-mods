import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parse } from "node-html-parser";

export function checkTitles(pages, origin, sitemap) {
  const titles = new Map(),
    indexed = new Set(),
    aliases = new Map(),
    errors = [];
  for (const [path, html] of pages) {
    const head = parse(html.split("</head>", 1)[0]);
    const title = head
      .querySelector("title")
      ?.text.trim()
      .replace(/\s+/gu, " ");
    const canonical = head
      .querySelector('link[rel="canonical"]')
      ?.getAttribute("href");
    if (!title) errors.push("Empty title " + path);
    const url = origin + path;
    if (canonical !== url) {
      if (
        /^\/gather-items\/[a-z_]+_fishing_spot$/u.test(path) &&
        canonical?.startsWith(url + "_") &&
        /^[0-9a-f]{8}$/u.test(canonical.slice(url.length + 1)) &&
        !sitemap.has(url) &&
        sitemap.has(canonical)
      ) {
        aliases.set(path, { canonical, title });
        continue;
      }
      errors.push("Incorrect canonical " + path + " → " + canonical);
    }
    indexed.add(url);
    if (!sitemap.has(url)) errors.push("Absent from sitemap " + url);
    if (!title) continue;
    const branded =
      path === "/"
        ? title.startsWith("Ancient Kingdoms Compendium")
        : path === "/map"
          ? title.startsWith("Ancient Kingdoms Map")
          : title.endsWith(" - Ancient Kingdoms") ||
            ((path === "/mods" || path.startsWith("/mods/")) &&
              title.endsWith(" - Ancient Kingdoms Mod"));
    if (!branded) errors.push("Missing brand " + path + " " + title);
    if ([...title].length > 70)
      errors.push("Review length " + path + " " + title);
    if (!titles.has(title)) titles.set(title, []);
    titles.get(title).push(path);
  }
  for (const [path, { canonical, title }] of aliases)
    if (!titles.get(title)?.includes(canonical.slice(origin.length)))
      errors.push("Fishing alias title differs " + path);
  for (const url of sitemap)
    if (!indexed.has(url)) errors.push("Missing rendered page " + url);
  const duplicates = [...titles].filter(([, paths]) => paths.length > 1);
  for (const [title, paths] of duplicates)
    errors.push("Duplicate " + title + " " + paths.join(", "));
  const summary =
    indexed.size +
    " canonical pages, " +
    aliases.size +
    " aliases, " +
    duplicates.length +
    " duplicate groups covering " +
    duplicates.flatMap(([, paths]) => paths).length +
    " pages";
  if (errors.length) throw new Error([summary, ...errors].join("\n"));
  return summary;
}

/** The prerendered pages, and the home page if the caller has rendered it. */
export function* renderedPages(directory, home) {
  if (home) yield ["/", home];
  for (const file of readdirSync(directory, { recursive: true })) {
    if (!file.endsWith(".html") || /^google[0-9a-f]+\.html$/u.test(file))
      continue;
    yield [
      "/" + file.slice(0, -5),
      readFileSync(join(directory, file), "utf8"),
    ];
  }
}

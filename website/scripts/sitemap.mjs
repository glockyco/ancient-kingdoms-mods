/**
 * Writes the sitemap from the pages of a build.
 *
 * A page's date is the day its visible text last changed. Each deploy keeps the
 * sitemap of the live site and the hash of each page's text in the branch
 * live-site, so a build that never goes live moves no date. GitHub can't read the
 * files from the live site, where Cloudflare may refuse its servers.
 */
import { createHash } from "node:crypto";
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getWorkerAssetsDir } from "@cloudflare/build-output-utils";
import { parse } from "node-html-parser";
import { renderedPages } from "./rendered-titles.mjs";

const SITE = "https://ancient-kingdoms.compendiums.org";
const SITEMAP = "sitemap.xml";
const HASHES = "sitemap-manifest.json";

/** What a reader sees in the main part of a page. */
export function visibleText(html) {
  const main = /<main\b[\s\S]*<\/main>/.exec(html)?.[0];
  if (!main) throw new Error("The page has no <main>");
  return main
    .replace(/<(script|style|svg)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->/g, "")
    .replace(/<(?:"[^"]*"|'[^']*'|[^'">])*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const hash = (text) =>
  createHash("sha256").update(text).digest("hex").slice(0, 16);

/** The address and text hash of every page that is its own canonical page. */
export function hashPages(pages) {
  const hashes = {};
  for (const [path, html] of pages) {
    const url = SITE + path;
    const canonical = parse(html.split("</head>", 1)[0])
      .querySelector('link[rel="canonical"]')
      ?.getAttribute("href");
    if (canonical === url) hashes[url] = hash(visibleText(html));
  }
  return hashes;
}

/**
 * The date of each page. A page keeps the date it is listed with, or keeps
 * having none, unless its text differs from the text that is live.
 */
export function datePages(hashes, live, today) {
  return Object.fromEntries(
    Object.entries(hashes)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([url, hash]) => [
        url,
        live.dates.has(url) && (live.hashes[url] ?? hash) === hash
          ? live.dates.get(url)
          : today,
      ]),
  );
}

export function sitemapXml(dates) {
  const urls = Object.entries(dates).map(
    ([url, date]) =>
      `  <url>\n    <loc>${url}</loc>\n${date ? `    <lastmod>${date}</lastmod>\n` : ""}  </url>\n`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("")}</urlset>\n`;
}

/** The date of each listed page, or undefined for one without a date. */
export function sitemapDates(xml) {
  return new Map(
    parse(xml)
      .querySelectorAll("url")
      .map((url) => [
        url.querySelector("loc").textContent,
        url.querySelector("lastmod")?.textContent,
      ]),
  );
}

/** The addresses of the routes without a parameter, such as /mechanics/combat. */
export function fixedRoutes(routes) {
  return readdirSync(routes, { recursive: true })
    .filter((file) => file.endsWith("+page.svelte") && !file.includes("["))
    .map((file) => `${SITE}/${file.replace(/\/?\+page\.svelte$/, "")}`);
}

const LIVE =
  "https://raw.githubusercontent.com/glockyco/ancient-kingdoms-mods/live-site";

async function readLive(file) {
  const response = await fetch(`${LIVE}/${file}`);
  if (!response.ok)
    throw new Error(`${response.url} answers ${response.status}`);
  return response.text();
}

export async function writeSitemap(root) {
  const assets = getWorkerAssetsDir(root);
  const hashes = hashPages(renderedPages(assets));
  const live = {
    dates: sitemapDates(await readLive(SITEMAP)),
    hashes: JSON.parse(await readLive(HASHES)),
  };
  const today = new Date().toISOString().slice(0, 10);
  // The home page renders on request with the live game version, so it has no date.
  const dates = { [`${SITE}/`]: undefined, ...datePages(hashes, live, today) };
  const missing = fixedRoutes(join(root, "src/routes")).filter(
    (url) => !(url in dates),
  );
  if (missing.length)
    throw new Error(`The build has no page for ${missing.join(", ")}`);
  writeFileSync(join(assets, SITEMAP), sitemapXml(dates));
  writeFileSync(join(assets, HASHES), JSON.stringify(hashes));
  const changed = Object.values(dates).filter((date) => date === today).length;
  console.log(
    `Sitemap with ${Object.keys(dates).length} pages, ${changed} of them dated today`,
  );
}

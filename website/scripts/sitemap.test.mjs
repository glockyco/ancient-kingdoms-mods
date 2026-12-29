import { expect, test } from "vitest";
import {
  datePages,
  fixedRoutes,
  hashPages,
  sitemapDates,
  sitemapXml,
  visibleText,
} from "./sitemap.mjs";

const site = "https://ancient-kingdoms.compendiums.org";
const page = (path, main, canonical = path) => [
  path,
  `<html><head><link rel="canonical" href="${site}${canonical}"></head><body><header>Items</header><main class="a">${main}</main><footer>v1</footer></body></html>`,
];

test("the text of a page leaves out markup, scripts and pictures", () => {
  const [, html] = page(
    "/a",
    `<h1 class="[&>svg]:h-4">Iron</h1><!--[--><script>let x = "<p>";</script><svg><title>Ore</title></svg>\n <p>Ore</p>`,
  );
  expect(visibleText(html)).toBe("Iron Ore");
});

test("a changed word dates that page and no other", () => {
  const before = hashPages([page("/a", "Iron 5"), page("/b", "Gold 7")]);
  const after = hashPages([
    page("/a", "Iron 6"),
    page("/b", `<b class="new">Gold</b> 7`),
    page("/c", "New"),
  ]);
  const live = {
    dates: new Map([
      [`${site}/a`, "2026-01-01"],
      [`${site}/b`, "2026-01-02"],
      [`${site}/gone`, "2026-01-03"],
    ]),
    hashes: before,
  };
  expect(datePages(after, live, "2026-05-05")).toEqual({
    [`${site}/a`]: "2026-05-05",
    [`${site}/b`]: "2026-01-02",
    [`${site}/c`]: "2026-05-05",
  });
});

test("a listed page whose live text is unknown keeps its date or its lack of one", () => {
  const hashes = hashPages([page("/a", "Iron"), page("/map", "Map")]);
  const dates = sitemapDates(
    sitemapXml({ [`${site}/a`]: "2026-01-01", [`${site}/map`]: undefined }),
  );
  expect(datePages(hashes, { dates, hashes: {} }, "2026-05-05")).toEqual({
    [`${site}/a`]: "2026-01-01",
    [`${site}/map`]: undefined,
  });
});

test("a page that names another as canonical is not listed", () => {
  expect(
    Object.keys(hashPages([page("/a", "Spot", "/a_1"), page("/a_1", "Spot")])),
  ).toEqual([`${site}/a_1`]);
});

test("fixed routes are the pages without a parameter", () => {
  const routes = fixedRoutes("src/routes");
  expect(routes).toEqual(
    expect.arrayContaining([
      `${site}/`,
      `${site}/items`,
      `${site}/mechanics/combat`,
    ]),
  );
  expect(routes.filter((url) => url.includes("["))).toEqual([]);
});

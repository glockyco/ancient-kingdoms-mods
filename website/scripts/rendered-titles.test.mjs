import { test } from "vitest";
import assert from "node:assert/strict";
import { checkTitles } from "./rendered-titles.mjs";
const origin = "https://example.test";
const doc = (path, title) =>
  "<head><title>" +
  title +
  '</title><link rel="canonical" href="' +
  origin +
  path +
  '"></head>';
const check = (pages) =>
  checkTitles(pages, origin, new Set(pages.map(([p]) => origin + p)));
test("duplicate entities report both canonical paths after decoding", () => {
  assert.throws(
    () =>
      check([
        ["/items/a", doc("/items/a", "A &amp; B - Ancient Kingdoms")],
        ["/skills/b", doc("/skills/b", "A &#38; B - Ancient Kingdoms")],
      ]),
    /Duplicate A & B .*\/items\/a, \/skills\/b/,
  );
});
test("reject empty titles, accidental aliases, missing pages, missing brand and excessive length", () => {
  for (const bad of ["", "A", "A".repeat(60) + " - Ancient Kingdoms"])
    assert.throws(
      () => check([["/items/x", doc("/items/x", bad)]]),
      /Empty title|Missing brand|Review length/,
    );
  assert.throws(
    () => check([["/a", doc("/b", "A - Ancient Kingdoms")]]),
    /Incorrect canonical/,
  );
  assert.throws(
    () => checkTitles([], origin, new Set([origin + "/"])),
    /Missing rendered page/,
  );
});
test("home participates and only matching fishing aliases are excluded", () => {
  const base = "/gather-items/calm_fishing_spot",
    spot = base + "_1234abcd",
    title = "Calm Fishing Spot - Ancient Kingdoms";
  const pages = [
    ["/", doc("/", "Ancient Kingdoms Compendium — Wiki, Map &amp; Guides")],
    [spot, doc(spot, title)],
  ];
  const sitemap = new Set(pages.map(([p]) => origin + p));
  assert.match(
    checkTitles([...pages, [base, doc(spot, title)]], origin, sitemap),
    /2 canonical pages, 1 aliases, 0 duplicate groups/,
  );
  assert.throws(
    () => checkTitles([...pages, [base, doc(spot, "Wrong")]], origin, sitemap),
    /alias title differs/,
  );
});

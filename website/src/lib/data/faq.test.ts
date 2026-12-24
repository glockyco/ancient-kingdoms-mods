import { expect, test } from "vitest";
import { missingAnchors } from "#lib/testing/route-anchors.ts";
import { FAQ } from "./faq";

const entries = FAQ.flatMap((topic) => topic.entries);

test("every link in an answer opens an existing page and section", () => {
  const hrefs = entries.flatMap((entry) =>
    entry.links.map((link) => link.href.replace(/\?[^#]*/, "")),
  );
  expect(missingAnchors(hrefs)).toEqual([]);
});

test("every topic and question has a link of its own", () => {
  const ids = [...FAQ.map((topic) => topic.id), ...entries.map((e) => e.id)];
  expect(new Set(ids).size).toBe(ids.length);
});

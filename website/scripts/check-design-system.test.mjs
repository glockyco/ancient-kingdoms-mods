import { expect, it } from "vitest";
import { violations } from "./check-design-system.mjs";

const link = "lib/components/EntityLink.svelte";
it.each([
  "text-xs",
  "text-[0.6875rem]",
  "font-size: 13px",
  "text-red-500",
  "color: #b03040",
  "bg-{tone}-400",
  "<button></button>",
  "<input />",
  '<div role="button"></div>',
])("rejects %s in a reference primitive", (source) => {
  expect(violations(link, source)).toHaveLength(1);
});

it("allows documented roles and local color owners", () => {
  expect(violations(link, "text-sm text-negative text-[14px]")).toEqual([]);
  expect(
    violations("lib/components/map/MapSidebar.svelte", "color: rgb(20 30 40)"),
  ).toEqual([]);
  expect(violations("lib/utils/format.ts", "text-quality-${id}")).toEqual([]);
  expect(violations("routes/items/+page.svelte", "bg-${tone}")).toHaveLength(1);
  expect(
    violations("lib/components/ui/button/button.svelte", "<button></button>"),
  ).toEqual([]);
});

it("asks for the named role of a written-out state color", () => {
  const page = "routes/items/+page.svelte";
  const amber = "text-amber-800 dark:text-amber-300";
  expect(violations(page, `<p class="text-sm ${amber}" />`)).toEqual([
    `${page}:1 Use text-highlight for this color.`,
  ]);
  expect(violations(page, `<p class="bg-amber-500/15 ${amber}" />`)).toEqual(
    [],
  );
  expect(violations(page, '<p class="text-highlight" />')).toEqual([]);
  expect(
    violations("routes/zones/+page.svelte", `<p class="${amber}" />`),
  ).toEqual([]);
});

it("checks prose links inside service descriptions without rejecting icons", () => {
  const service = "lib/utils/roles.ts";
  expect(
    violations(
      service,
      '<a href="/items" class="hover:underline text-blue-600">Items</a>',
    ),
  ).toHaveLength(1);
  expect(
    violations(service, '<a href="/items" class="reference-link">Items</a>'),
  ).toEqual([]);
  expect(violations(service, '<Icon class="text-blue-600" />')).toEqual([]);
});

it.each([
  "\u2018",
  "\u2019",
  "\u201c",
  "\u201d",
  "&ldquo;",
  "&#8217;",
  "&#x201D;",
])("rejects smart punctuation in page copy: %s", (source) => {
  expect(violations("routes/quests/[id]/+page.svelte", source)).toHaveLength(1);
});

it("allows straight quotes in copy", () => {
  expect(violations("lib/data/game-bugs.ts", 'It\'s marked "Keep".')).toEqual(
    [],
  );
});

it.each([
  "<h2>Combat stats</h2>",
  '<dt class="text-muted-foreground">Success per try</dt>',
  '<summary>{alchemy ? "Alchemy tables" : "Cooking Ovens"}</summary>',
  '<script>const section = { label: "Combat stats" };</script>',
])("rejects a label without title-style capitalization: %s", (source) => {
  expect(violations("routes/items/+page.svelte", source)).toHaveLength(1);
});

it("allows title-style labels, prose and muted notes in labels", () => {
  for (const source of [
    "<h2>Start and Hand-In at {name}'s House</h2>",
    "<th>Every {n}th Level, 5 yd Away</th>",
    "<p>Combat stats of one monster.</p>",
    '<summary>Player Tips <span class="text-muted-foreground">Contains spoilers</span></summary>',
  ])
    expect(violations("routes/items/+page.svelte", source)).toEqual([]);
});

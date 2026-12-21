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
  "<button>",
  "<input />",
  '<div role="button">',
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
    violations("lib/components/ui/button/button.svelte", "<button>"),
  ).toEqual([]);
});

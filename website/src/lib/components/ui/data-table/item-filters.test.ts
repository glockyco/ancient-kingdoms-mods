import { expect, it } from "vitest";
import { restoreItemFilters } from "./item-filters.ts";

const slot = { id: "slot", value: ["Head"] };
const stats = (value: unknown) => ({ id: "stats", value });

it("retains the chosen order and mode while removing obsolete and duplicate stat fields", () => {
  const mixed = stats({
    stats: ["health_bonus", "obsolete", "strength", "health_bonus"],
    mode: "any",
  });
  expect(restoreItemFilters([mixed, slot, mixed])).toEqual([
    stats({ stats: ["health_bonus", "strength"], mode: "any" }),
    slot,
  ]);
});
it.each([
  null,
  "health",
  { stats: ["health"], mode: "all" },
  { stats: "mana_bonus", mode: "all" },
  { stats: ["strength"], mode: "invalid" },
])(
  "discards unusable stat state without losing other filters (%j)",
  (value) => {
    expect(restoreItemFilters([slot, stats(value)])).toEqual([slot]);
  },
);
it("preserves an explicit match mode before a stat is picked", () => {
  const mode = stats({ stats: [], mode: "any" });
  expect(restoreItemFilters([mode])).toEqual([mode]);
});

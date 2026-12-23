import { expect, test } from "vitest";
import {
  repeatedDrop,
  lootRelation,
  dropChance,
  sourceColumns,
} from "./drop-relations.ts";

test("both directions sort on per-kill probability and distinguish zero from unknown", () => {
  expect(dropChance({ rate: null })).toBeNull();
  expect(dropChance({ drop_rate: 0.75, per_kill_chance: 0 })).toBe(0);
  expect(dropChance({ rate: 0.75, per_kill_chance: 0 })).toBe(0);
  const sources = sourceColumns({ id: "zone" }, 160, 112);
  expect(
    sources.map((c) => c.id ?? ("accessorKey" in c && c.accessorKey)),
  ).toEqual(["type", "monster_name", "chance", "level", "zone"]);
  expect(sources[2]).toMatchObject({ accessorFn: dropChance });
});
test("loot columns reflect actual notes, bestiary status and accessible Fatecharm chances", () => {
  const keys = (...args: Parameters<typeof lootRelation>) =>
    lootRelation(...args).columns.map(
      (c) => c.id ?? ("accessorKey" in c && c.accessorKey),
    );
  expect(keys([{ note: null }], false, true)).toEqual([
    "item_name",
    "rate",
    "quality",
  ]);
  const row = { note: "Only during event", per_kill_chance_with_fatecharm: 0 };
  expect(keys([row], true, true)).toEqual([
    "is_bestiary",
    "item_name",
    "note",
    "rate",
    "per_kill_chance_with_fatecharm",
    "quality",
  ]);
  expect(keys([row], false, false)).toEqual([
    "item_name",
    "note",
    "rate",
    "quality",
  ]);
});

test("repeated drops preserve small chances and reject invalid trials", () => {
  expect(repeatedDrop(0.1, 2)).toBeCloseTo(0.19);
  expect(repeatedDrop(1e-18, 100)).toBeCloseTo(1e-16, 20);
  expect(repeatedDrop(1, 1)).toBe(1);
  expect(repeatedDrop(0, 5)).toBe(0);
  expect(repeatedDrop(0.1, 1.5)).toBeNull();
  expect(repeatedDrop(1.1, 1)).toBeNull();
});

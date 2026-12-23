import { expect, test } from "vitest";
import { getDb } from "#lib/db.server.ts";
import { levelingExamples } from "./leveling.server.ts";

test("level suggestions use distinct placements at the selected level", () => {
  const examples = levelingExamples(getDb());
  const levels = new Set(examples.map((row) => row.level));
  for (let level = 1; level < 50; level++) expect(levels.has(level)).toBe(true);
  expect(examples.filter((row) => row.level === 20)).toMatchObject([
    {
      zone: "Twilight Forest",
      monster: "Lizardman Sentinel",
      points: 3,
      dungeon: 0,
    },
    {
      zone: "Lizardmen's Den",
      monster: "Lizardman Sentinel",
      points: 6,
      dungeon: 1,
    },
  ]);
});

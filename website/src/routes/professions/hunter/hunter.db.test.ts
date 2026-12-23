import { expect, test } from "vitest";
import { getDb } from "#lib/db.server.ts";
import { loadAcquisition } from "#lib/server/acquisition.ts";
import {
  calculateMethodProbabilities,
  BASELINE_ASSUMPTIONS,
} from "#lib/acquisition/rules.ts";
import { huntingDropChance } from "#lib/calculation/hunting.ts";
import { load } from "./+page.server";

test("every hunting ground agrees with the acquisition model at each skill setting", async () => {
  const { monsters } = await load();
  const db = getDb();
  const model = await loadAcquisition(db, {
    kind: "monsters",
    monsterIds: monsters.map((m) => m.id),
  });
  const grounds = monsters.flatMap((m) => m.grounds);
  expect(
    grounds
      .filter((g) => g.monster === "goat" && g.low <= 15 && g.high >= 15)
      .map((g) => g.items.find((i) => i.id === "goat_shank")?.base),
  ).toEqual([expect.closeTo(0.1), expect.closeTo(0.2)]);
  for (const ground of grounds) {
    const row = model.methods.get(ground.method)!;
    const detail = model.rows.details.kill.find((k) => k.id === ground.method)!;
    if (ground.placement)
      expect(
        db
          .prepare(
            "SELECT 1 FROM acquisition_providers_monster_spawns WHERE method_id=? AND monster_spawn_id=?",
          )
          .get(ground.method, ground.placement),
      ).toBeDefined();
    for (const skill of [0, 0.05, 0.2, 0.99, 1]) {
      const expected = calculateMethodProbabilities(model.rows, row, detail, {
        assumptions: {
          ...BASELINE_ASSUMPTIONS,
          scenario: "entered",
          huntingFraction: skill,
        },
      }).filter((r) => r.target.kind === "item");
      expect(ground.items.length).toBe(expected.length);
      for (const item of ground.items) {
        const result = expected.find(
          (r) => r.target.kind === "item" && r.target.itemId === item.id,
        );
        const actual = item.boosted
          ? huntingDropChance(item.base, item.quality, skill)
          : item.base;
        expect(result?.probability).toBeCloseTo(actual, 10);
        if (item.id.endsWith("_hide")) expect(actual).toBeCloseTo(0.0784);
        if (item.id === "panther_loin" && skill === 0.2)
          expect(actual).toBeCloseTo(0.2);
      }
    }
  }
  expect(huntingDropChance(0.75, 1, 1)).toBe(1);
});

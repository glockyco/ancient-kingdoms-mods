import Database from "better-sqlite3";
import { afterAll, expect, test } from "vitest";
import { DB_SOURCE_PATH } from "#lib/constants/constants.ts";

const db = new Database(DB_SOURCE_PATH, { readonly: true });
afterAll(() => {
  db.close();
});

test("Hunting boosts only Uncommon and Magic meat, with the advertised panther rates", () => {
  // The export classifies cuts as general items. Review new eligible IDs before describing them as meat.
  const drops = db
    .prepare(
      `
SELECT k.monster_id, e.item_id, e.quality, e.probability
FROM acquisition_kill_details k JOIN loot_pool_entries e ON e.pool_id=k.loot_pool_id
WHERE k.is_hunt AND NOT k.is_boss
`,
    )
    .all() as {
    monster_id: string;
    item_id: string;
    quality: number;
    probability: number;
  }[];
  const eligible = drops.filter((row) => row.quality > 0);
  expect(new Set(eligible.map((row) => row.quality))).toEqual(new Set([1, 2]));
  expect(new Set(eligible.map((row) => row.item_id))).toEqual(
    new Set([
      "bison_prime_cut",
      "bison_rump",
      "deer_haunch",
      "deer_prime_cut",
      "goat_prime_rib",
      "goat_shank",
      "magmadrake_flank",
      "magmadrake_prime_cut",
      "panther_loin",
      "panther_prime_cut",
      "sabretooth_prime_meat",
      "sabretooth_rump",
    ]),
  );
  for (const [id, quality, probabilities] of [
    ["panther_loin", 1, [0.1]],
    ["panther_hide", 0, [0.04, 0.04]],
    ["sabretooth_hide", 0, [0.04, 0.04]],
  ] as const) {
    expect(
      drops
        .filter((row) => row.item_id === id && row.quality === quality)
        .map((row) => row.probability),
    ).toEqual(probabilities);
  }
});

test("each Adventurer quest grants one rune and the same Adventure Essence for every class", () => {
  const quests = db
    .prepare(
      `
SELECT q.id, COUNT(*) FILTER (WHERE s.slot_kind='shared') AS shared,
COUNT(*) FILTER (WHERE s.slot_kind='shared' AND s.amount=1 AND s.item_id IN ('elven_rune','frozen_rune','molten_rune','rune_of_valor')) AS runes,
COUNT(DISTINCT s.class_id) FILTER (WHERE s.slot_kind='class' AND s.amount=1 AND s.item_id='adventurers_essence') AS essence,
COUNT(*) FILTER (WHERE s.slot_kind='class') AS slots
FROM quests q LEFT JOIN quest_reward_slots s ON s.quest_id=q.id
WHERE q.is_adventurer_quest GROUP BY q.id
`,
    )
    .all() as { id: string }[];
  const classes = db.prepare("SELECT COUNT(*) FROM classes").pluck().get();
  expect(quests.length).toBeGreaterThan(0);
  for (const { id, ...rewards } of quests)
    expect(rewards, id).toEqual({
      shared: 1,
      runes: 1,
      essence: classes,
      slots: classes,
    });
});

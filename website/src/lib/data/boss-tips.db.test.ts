import Database from "better-sqlite3";
import { expect, test } from "vitest";
import { COMPENDIUM_VERSION } from "#lib/constants/version.ts";
import { BOSS_TIPS, TIPS_READ_FOR } from "./boss-tips";

test("players' advice was reviewed for this game version", () => {
  expect(
    TIPS_READ_FOR,
    "Compare each tip with the boss's changes and newer posts, then update TIPS_READ_FOR",
  ).toBe(COMPENDIUM_VERSION);
});

test("every tip answers an ability its boss has and links pages that exist", () => {
  const db = new Database("data/compendium.db", { readonly: true });
  const problems: string[] = [];
  for (const [boss, tips] of Object.entries(BOSS_TIPS))
    for (const { skillId, text } of tips) {
      if (
        skillId &&
        !db
          .prepare(
            "SELECT 1 FROM monster_skills WHERE monster_id = ? AND skill_id = ?",
          )
          .get(boss, skillId)
      )
        problems.push(`${boss} has no ${skillId}`);
      for (const [, table, id] of text.matchAll(
        /\]\(\/(items|skills)\/(\w+)\)/g,
      ))
        if (!db.prepare(`SELECT 1 FROM ${table} WHERE id = ?`).get(id))
          problems.push(`/${table}/${id} does not exist`);
    }
  db.close();
  expect(problems).toEqual([]);
});

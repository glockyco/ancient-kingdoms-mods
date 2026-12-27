import { expect, test } from "vitest";
import { getDb } from "#lib/db.server.ts";
import { nameContexts } from "./name-context.ts";

test("the localized quest log has four class-specific routes with the same base name", () => {
  const db = getDb();
  const quests = db
    .prepare("SELECT id FROM quests WHERE name=?")
    .all("Journey into the Frozen Abyss") as { id: string }[];
  const contexts = nameContexts(db, "quest");
  expect(quests.map((q) => contexts.get(q.id)).sort()).toEqual([
    "Cleric/Druid",
    "Ranger/Rogue/Bard",
    "Warrior/Paladin",
    "Wizard/Necromancer",
  ]);
});
test("use the actual summoner and caster for homonymous skills even when gameplay flags are false", () => {
  const db = getDb();
  const contexts = nameContexts(db, "skill");
  expect(contexts.get("mercenary_grave_bolt")).toBe("Necromancer Mercenary");
  expect(contexts.get("mercenary_skeleton_archer_shot")).toBe(
    "Mercenary's Skeleton Archer",
  );
  expect(contexts.get("grave_bolt")).toBeUndefined();
  expect(contexts.get("mercenary_bone_arrow")).toBe(
    "Mercenary's Skeleton Archer",
  );
  expect(contexts.get("bone_arrow")).toBe("Skeleton Archer");
  expect(contexts.get("mercenary_soul_reaping")).toBe(
    "Mercenary's Frost Reaper",
  );
});

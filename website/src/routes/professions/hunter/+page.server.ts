import { huntGrounds } from "#lib/queries/hunt-grounds.ts";
import { readProfession } from "#lib/queries/professions.ts";
import { projectMonsterLoot } from "#lib/acquisition/projections.ts";
import { contextualMonsterDrops } from "#lib/queries/monster-drops.ts";
import { acquisitionQuery, loadAcquisition } from "#lib/server/acquisition.ts";
import { getDb } from "#lib/db.server.ts";
import { getEntityImagePaths } from "#lib/server/entity-image-paths.ts";
import type { PageServerLoad } from "./$types";

export const prerender = true;

interface HunterMonster {
  id: string;
  name: string;
  level_min: number;
  level_max: number;
}

export const load = (async () => {
  const db = getDb();

  const profession = await readProfession(acquisitionQuery(db), "hunter");

  const monsters = db
    .prepare(
      `
    SELECT DISTINCT
      m.id,
      m.name,
      m.level_min,
      m.level_max
    FROM monsters m
    JOIN acquisition_kill_details context ON context.monster_id = m.id
    WHERE context.is_hunt = 1 AND NOT context.is_boss AND m.is_dummy = 0
    ORDER BY m.level_min, m.name
  `,
    )
    .all() as HunterMonster[];

  const model = await loadAcquisition(db, {
    kind: "monsters",
    monsterIds: monsters.map((m) => m.id),
  });
  const methods = monsters
    .flatMap((m) => projectMonsterLoot(model, m.id).contexts)
    .filter((method) => method.detail.is_hunt && !method.detail.is_boss);
  const drops = await contextualMonsterDrops(
    acquisitionQuery(db),
    methods,
    model,
  );

  // Only direct, above-Common pool entries use Hunting. Extra rewards
  // (such as dungeon fragments) and combined hide chances stay at baseline.
  const boosted = new Map<string, Set<string>>();
  for (const method of methods) {
    const entries =
      model.entriesByPool.get(String(method.detail.loot_pool_id)) ?? [];
    const items = new Set<string>();
    for (const entry of entries) {
      if (Number(entry.quality) <= 0) continue;
      if (
        !entry.item_id ||
        entry.withheld ||
        entry.resolution !== "direct" ||
        entry.quest_gate !== "none" ||
        items.has(entry.item_id)
      ) {
        throw new Error("Review Hunting drop rules for " + method.methodId);
      }
      items.add(entry.item_id);
    }
    boosted.set(method.methodId, items);
  }

  const locations = methods
    .flatMap((method) => huntGrounds(model, method))
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name) || a.low - b.low || a.high - b.high,
    );
  const grounds = locations.map((location) => {
    const items = drops
      .filter((drop) => drop.method_id === location.method)
      .sort(
        (a, b) =>
          b.quality - a.quality || a.item_name.localeCompare(b.item_name),
      )
      .map((drop) => {
        if (drop.rate === null || drop.redacted)
          throw new Error(
            "Missing public hunting chance for " + location.method,
          );
        return {
          id: drop.item_id,
          name: drop.item_name,
          quality: drop.quality,
          base: drop.rate,
          boosted: boosted.get(location.method)?.has(drop.item_id) ?? false,
          icon: drop.visual_public_path,
          tooltip: drop.tooltip_html,
        };
      });
    if (!items.length)
      throw new Error("Missing hunt drops for " + location.method);
    return { ...location, items };
  });
  const monsterImagePaths = getEntityImagePaths(
    db,
    "monster",
    monsters.map((monster) => monster.id),
  );
  return {
    profession,
    monsters: monsters.map((m) => ({
      ...m,
      grounds: grounds.filter((g) => g.monster === m.id),
    })),
    monsterImagePaths,
  };
}) satisfies PageServerLoad;

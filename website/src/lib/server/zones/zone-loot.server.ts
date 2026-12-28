import type Database from "better-sqlite3";
import { projectMonsterLoot } from "#lib/acquisition/projections.ts";
import { dropChance } from "#lib/components/drop-relations.ts";
import { contextualMonsterDrops } from "#lib/queries/monster-drops.ts";
import { acquisitionQuery, loadAcquisition } from "#lib/server/acquisition.ts";
import type { ZoneBossLoot, ZoneMonster } from "#lib/types/zones.ts";

/** What each boss and elite of a zone can drop, most likely first. Quest items and hidden items are left out. */
export async function loadZoneLoot(
  db: Database.Database,
  monsters: readonly ZoneMonster[],
): Promise<ZoneBossLoot[]> {
  const item = db.prepare(
    `SELECT i.slot, i.item_level,
       (SELECT json_group_array(r.class_id) FROM item_class_requirements r
         WHERE r.item_id = i.id AND r.class_id IS NOT NULL) AS classes
     FROM items i WHERE i.id = ?`,
  );
  const loot: ZoneBossLoot[] = [];
  for (const monster of monsters) {
    const model = await loadAcquisition(db, {
      kind: "monsters",
      monsterIds: [monster.id],
    });
    const methods = projectMonsterLoot(model, monster.id).contexts.filter(
      (method) => method.ruleId !== "lootless",
    );
    const drops = new Map<string, ZoneBossLoot["drops"][number]>();
    for (const drop of await contextualMonsterDrops(
      acquisitionQuery(db),
      methods,
      model,
    )) {
      if (!drop.is_bestiary || drop.redacted) continue;
      const chance = dropChance(drop) ?? 0;
      if ((drops.get(drop.item_id)?.chance ?? -1) >= chance) continue;
      const row = item.get(drop.item_id) as {
        slot: string | null;
        item_level: number;
        classes: string;
      };
      drops.set(drop.item_id, {
        id: drop.item_id,
        name: drop.item_name,
        image: drop.visual_public_path,
        quality: drop.quality,
        chance,
        slot: row.slot,
        item_level: row.item_level,
        classes: JSON.parse(row.classes) as string[],
      });
    }
    if (drops.size)
      loot.push({
        id: monster.id,
        name: monster.name,
        image: monster.visual_public_path,
        drops: [...drops.values()].sort(
          (a, b) =>
            b.chance - a.chance ||
            b.item_level - a.item_level ||
            a.name.localeCompare(b.name),
        ),
      });
  }
  return loot;
}

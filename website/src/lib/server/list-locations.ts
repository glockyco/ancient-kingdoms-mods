import { fishingSpotBaseId } from "#lib/utils/fishing-spot.ts";
import type Database from "better-sqlite3";

// Match the physical markers published by the map. Only zone rows can use
// their specific altar as evidence for a wave without a physical spawn.
const positions = {
  monster: `SELECT monster_id AS id FROM monster_spawns WHERE position_x IS NOT NULL AND position_y IS NOT NULL
 UNION SELECT k.monster_id FROM acquisition_kill_details k
 JOIN acquisition_methods m ON m.id=k.id AND m.rooted=1
 JOIN monster_spawns s ON s.id=k.parent_monster_spawn_id
 WHERE s.position_x IS NOT NULL AND s.position_y IS NOT NULL`,
  npc: "SELECT DISTINCT npc_id AS id FROM npc_spawns WHERE position_x IS NOT NULL AND position_y IS NOT NULL",
  resource:
    "SELECT DISTINCT s.resource_id AS id, r.is_fishing_spot FROM gathering_resource_spawns s JOIN gathering_resources r ON r.id=s.resource_id WHERE s.position_x IS NOT NULL AND s.position_y IS NOT NULL",
  altar:
    "SELECT id FROM altars WHERE position_x IS NOT NULL AND position_y IS NOT NULL",
  quest: `SELECT DISTINCT m.quest_id AS id FROM npc_quest_memberships m
 JOIN npc_spawns s ON s.id=m.npc_spawn_id
 WHERE s.position_x IS NOT NULL AND s.position_y IS NOT NULL`,
};

export function withLocations<T extends { id: string }>(
  db: Database.Database,
  kind: keyof typeof positions,
  rows: readonly T[],
) {
  const ids = new Set(
    db
      .prepare<[], { id: string; is_fishing_spot?: number }>(positions[kind])
      .all()
      .flatMap((row) =>
        row.is_fishing_spot ? [row.id, fishingSpotBaseId(row.id)] : [row.id],
      ),
  );
  return rows.map((row) => ({ ...row, hasMap: ids.has(row.id) }));
}

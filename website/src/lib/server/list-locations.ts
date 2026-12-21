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
    "SELECT DISTINCT resource_id AS id FROM gathering_resource_spawns WHERE position_x IS NOT NULL AND position_y IS NOT NULL",
  altar:
    "SELECT id FROM altars WHERE position_x IS NOT NULL AND position_y IS NOT NULL",
  quest: `SELECT DISTINCT m.quest_id AS id FROM npc_quest_memberships m
 JOIN npc_spawns s ON s.npc_id=m.npc_id
 WHERE s.position_x IS NOT NULL AND s.position_y IS NOT NULL`,
};

export function withLocations<T extends { id: string }>(
  db: Database.Database,
  kind: keyof typeof positions,
  rows: readonly T[],
) {
  const ids = new Set(
    db
      .prepare<[], { id: string }>(positions[kind])
      .all()
      .map((row) => row.id),
  );
  return rows.map((row) => ({ ...row, hasMap: ids.has(row.id) }));
}

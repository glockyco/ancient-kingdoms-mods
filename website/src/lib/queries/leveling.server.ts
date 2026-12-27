import type Database from "better-sqlite3";

interface LevelExample {
  level: number;
  image: string | null;
  monsterId: string;
  monster: string;
  zoneId: string;
  zone: string;
  dungeon: number;
  points: number;
}

// One example per environment. Count physical placements once even when
// several acquisition methods share them. No claim about travel or XP/hour.
export function levelingExamples(db: Database.Database) {
  return db
    .prepare<[], LevelExample>(
      `
 WITH candidates AS (
 SELECT s.level,m.id monsterId,m.name monster,z.id zoneId,z.name zone,
 z.is_dungeon dungeon, count(distinct s.id) points
 FROM acquisition_providers_monster_spawns p
 JOIN acquisition_methods a ON a.id=p.method_id AND a.rooted=1
 JOIN acquisition_kill_details k ON k.id=a.id AND k.event_kind='authored'
 JOIN monster_spawns s ON s.id=p.monster_spawn_id AND s.monster_id=k.monster_id
 JOIN monster_variants v ON v.id=s.variant_id
 JOIN monsters m ON m.id=s.monster_id
 JOIN zones z ON z.id=s.zone_id
 WHERE NOT (m.is_hunt OR m.is_elite OR m.is_fabled OR m.is_boss OR m.is_dummy OR m.is_summonable)
 AND m.season IS NULL AND s.base_exp>0 AND m.does_respawn AND v.respawn_probability=1
 AND m.spawn_time_start=m.spawn_time_end AND s.position_x IS NOT NULL AND s.position_y IS NOT NULL
 GROUP BY s.level,m.id,z.id
 ), ranked AS (
 SELECT *,row_number() OVER (PARTITION BY level,dungeon ORDER BY points DESC,zoneId,monsterId) AS choice FROM candidates
 )
 SELECT level,monsterId,monster,zoneId,zone,dungeon,points,va.public_path AS image
 FROM ranked LEFT JOIN visual_assets va ON va.entity_id=monsterId AND va.domain='monster' AND va.kind='primary'
 WHERE choice=1 ORDER BY level,dungeon
 `,
    )
    .all();
}

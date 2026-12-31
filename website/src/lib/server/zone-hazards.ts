import type Database from "better-sqlite3";
import { statName } from "#lib/stats.ts";
import type { StatId } from "#lib/generated/stat-vocabulary.ts";

/** Damage that a zone deals to everyone inside some of its areas. */
export interface ZoneHazard {
  skillId: string;
  skillName: string;
  areas: string[];
  damagePerSecond: number;
  damageType: string;
  resistNeeded: number;
  resistName: string;
}

// Source: server-scripts/ZoneTrigger.cs:ActiveEnviromentHazard — a player or mercenary below the resist threshold gets the hazard's debuff, on entry and every 5 seconds.
export function loadZoneHazards(
  db: Database.Database,
  zoneId: string,
): ZoneHazard[] {
  const rows = db
    .prepare(
      `SELECT s.id, s.name, s.damage_over_time_type, zt.hazard_threshold,
         json_extract(s.healing_per_second_bonus, '$.base_value') AS health_per_second,
         json_group_array(zt.name ORDER BY zt.name) AS areas
       FROM zone_triggers zt
       JOIN zones z ON z.zone_id = zt.zone_id
       JOIN skills s ON s.id = zt.environment_hazard_skill_id
       WHERE z.id = ?
       GROUP BY s.id, zt.hazard_threshold
       ORDER BY s.name`,
    )
    .all(zoneId) as Array<{
    id: string;
    name: string;
    damage_over_time_type: string;
    hazard_threshold: number;
    health_per_second: number;
    areas: string;
  }>;
  return rows.map((row) => ({
    skillId: row.id,
    skillName: row.name,
    areas: JSON.parse(row.areas) as string[],
    damagePerSecond: -row.health_per_second,
    damageType: row.damage_over_time_type,
    resistNeeded: row.hazard_threshold,
    resistName: statName(
      `${row.damage_over_time_type.toLowerCase()}_resist` as StatId,
    ),
  }));
}

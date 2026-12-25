import type Database from "better-sqlite3";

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
      `SELECT s.id, s.name, s.damage_over_time_type, s.tooltip_template,
         json_extract(s.healing_per_second_bonus, '$.base_value') AS health_per_second,
         json_group_array(zt.name ORDER BY zt.name) AS areas
       FROM zone_triggers zt
       JOIN zones z ON z.zone_id = zt.zone_id
       JOIN skills s ON s.id = zt.environment_hazard_skill_id
       WHERE z.id = ?
       GROUP BY s.id
       ORDER BY s.name`,
    )
    .all(zoneId) as Array<{
    id: string;
    name: string;
    damage_over_time_type: string;
    tooltip_template: string;
    health_per_second: number;
    areas: string;
  }>;
  return rows.map((row) => {
    // The game keeps the threshold on the area, and the skill's own text states it.
    const threshold = /less than (\d+) (\w+ Resist)/.exec(row.tooltip_template);
    if (!threshold)
      throw new Error(`Zone hazard ${row.id} states no resist threshold`);
    return {
      skillId: row.id,
      skillName: row.name,
      areas: JSON.parse(row.areas) as string[],
      damagePerSecond: -row.health_per_second,
      damageType: row.damage_over_time_type,
      resistNeeded: Number(threshold[1]),
      resistName: threshold[2],
    };
  });
}

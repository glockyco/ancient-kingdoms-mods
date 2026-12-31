import type Database from "better-sqlite3";
import type { AncientsTrial } from "#lib/types/zones.ts";
import { getEntityImagePaths } from "#lib/server/entity-image-paths.ts";

/** The Trial of the Ancients, when it takes place in the zone. */
export function loadAncientsTrial(
  db: Database.Database,
  zoneId: string,
): AncientsTrial | null {
  const trial = db
    .prepare(
      "SELECT id, start_delay_seconds, health_multiplier FROM ancients_trial WHERE zone_id = ?",
    )
    .get(zoneId) as
    | { id: string; start_delay_seconds: number; health_multiplier: number }
    | undefined;
  if (!trial) return null;
  const waves = db
    .prepare(
      "SELECT wave_number, seconds_to_complete FROM ancients_trial_waves WHERE trial_id = ? ORDER BY wave_number",
    )
    .all(trial.id) as { wave_number: number; seconds_to_complete: number }[];
  // Source: server-scripts/TrialAncientsEvent.cs:SummonMonsters — each monster gets the trial's Health multiplier in place of its own.
  const monsters = db
    .prepare(
      `SELECT member.wave_number, m.id, m.name, COUNT(*) AS count,
         MIN(member.level) AS level_min, MAX(member.level) AS level_max,
         CAST(ROUND(MIN(v.health_base + v.health_per_level * (member.level - 1)) * t.health_multiplier) AS INTEGER) AS health_min,
         CAST(ROUND(MAX(v.health_base + v.health_per_level * (member.level - 1)) * t.health_multiplier) AS INTEGER) AS health_max
       FROM ancients_trial_monsters member
       JOIN ancients_trial t ON t.id = member.trial_id
       JOIN monsters m ON m.id = member.monster_id
       JOIN monster_variants v ON v.id = member.variant_id
       WHERE member.trial_id = ?
       GROUP BY member.wave_number, m.id
       ORDER BY member.wave_number, MIN(member.ordinal)`,
    )
    .all(trial.id) as (Omit<
    AncientsTrial["waves"][number]["monsters"][number],
    "image"
  > & { wave_number: number })[];
  const images = getEntityImagePaths(
    db,
    "monster",
    monsters.map((monster) => monster.id),
  );
  return {
    start_delay_seconds: trial.start_delay_seconds,
    health_multiplier: trial.health_multiplier,
    waves: waves.map(({ wave_number, seconds_to_complete }) => ({
      number: wave_number + 1,
      seconds: seconds_to_complete,
      monsters: monsters
        .filter((monster) => monster.wave_number === wave_number)
        .map((monster) => ({ ...monster, image: images[monster.id] })),
    })),
  };
}

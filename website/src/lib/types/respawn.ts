/** The lowest and highest value. */
export interface ValueRange {
  min: number;
  max: number;
}

/**
 * Common respawn-related fields shared across monster types.
 * Used by MonsterListView (monsters overview), ZoneMonster (zone detail) and SlayerTarget.
 *
 * Spawns of one monster can have different timers, so each row has a range. It is null
 * if none of the spawns has a respawn timer.
 */
export interface RespawnInfo {
  respawn_time_min: number | null;
  respawn_time_max: number | null;
  respawn_probability_min: number | null;
  respawn_probability_max: number | null;
  spawn_time_start: number;
  spawn_time_end: number;
  special_spawn_type: string | null;
}

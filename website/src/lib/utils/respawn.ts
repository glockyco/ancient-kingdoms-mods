import type { RespawnInfo, ValueRange } from "#lib/types/respawn.ts";
import { formatDuration, formatRange } from "./format";

/**
 * Display names for special spawn types
 */
const SPAWN_TYPE_DISPLAY: Record<string, string> = {
  altar: "Altar",
  // Source: server-scripts/SummonMonster.cs:Update,AreAllPlaceholdersDead — the monster appears once its placed guards are dead.
  summon: "Guards Dead",
  placeholder: "On Death",
};

/** The range of the values. Needs at least one value. */
export function rangeOf(values: readonly number[]): ValueRange {
  return { min: Math.min(...values), max: Math.max(...values) };
}

/** Format a range, or a single value if both ends are equal. */
export function formatValueRange(
  { min, max }: ValueRange,
  format: (value: number) => string,
): string {
  return min === max ? format(min) : formatRange(format(min), format(max));
}

/**
 * Format respawn time from RespawnInfo
 */
export function formatRespawnTime(info: RespawnInfo): string {
  if (info.respawn_time_min === null || info.respawn_time_max === null)
    return "-";
  return formatValueRange(
    { min: info.respawn_time_min, max: info.respawn_time_max },
    formatDuration,
  );
}

/**
 * Format respawn probability as percentage
 */
export function formatRespawnChance(info: RespawnInfo): string {
  if (
    info.respawn_probability_min === null ||
    info.respawn_probability_max === null ||
    info.respawn_probability_min === 1
  )
    return "-";
  return formatValueRange(
    { min: info.respawn_probability_min, max: info.respawn_probability_max },
    (chance) => `${Math.round(chance * 100)}%`,
  );
}

/**
 * Format special spawn conditions (time windows, altar, summon, placeholder)
 */
export function formatSpecialSpawn(info: RespawnInfo): string {
  if (info.spawn_time_start !== 0 || info.spawn_time_end !== 0) {
    return formatRange(
      `${info.spawn_time_start}:00`,
      `${info.spawn_time_end}:00`,
    );
  }
  if (info.special_spawn_type) {
    return (
      SPAWN_TYPE_DISPLAY[info.special_spawn_type] ?? info.special_spawn_type
    );
  }
  return "-";
}

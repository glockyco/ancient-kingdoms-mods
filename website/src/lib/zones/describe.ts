import type { RespawnInfo } from "#lib/types/respawn.ts";
import type { ZoneGate, ZoneTrap } from "#lib/types/zones.ts";
import { formatNumber } from "#lib/utils/format.ts";
import { formatRespawnChance, formatRespawnTime } from "#lib/utils/respawn.ts";

const list = (parts: (string | false | null)[]) =>
  parts.filter(Boolean).join(", ");

export function describeLevels(low: number | null, high: number | null) {
  if (low === null || high === null) return null;
  return low === high ? `Level ${low}` : `Level ${low} to ${high}`;
}

/** When a boss or elite can be found, as one short line. */
export function describeReturn(monster: RespawnInfo): string {
  // Source: server-scripts/SummonMonster.cs:Update,AreAllPlaceholdersDead — a summoned monster appears once its placed guards are dead.
  const guarded = monster.special_spawn_type === "summon";
  if (monster.respawn_time_min === null) {
    if (guarded) return "Appears once its guards are dead";
    if (monster.special_spawn_type === "altar") return "Appears at an altar";
    if (monster.special_spawn_type === "placeholder")
      return "Appears when another monster dies";
    return "Doesn't respawn";
  }
  const chance = formatRespawnChance(monster);
  return list([
    `Respawns in ${formatRespawnTime(monster)}`,
    chance !== "-" && `${chance} chance`,
    guarded && "once its guards are dead",
    (monster.spawn_time_start !== 0 || monster.spawn_time_end !== 0) &&
      `only from ${monster.spawn_time_start}:00 to ${monster.spawn_time_end}:00`,
  ]);
}

/** What a gate asks for besides its key, after a lead such as where it starts. */
export function describeGate(gate: ZoneGate, lead: string): string {
  return list([
    lead,
    gate.level !== null && `level ${gate.level}`,
    gate.item_level !== null &&
      `${formatNumber(gate.item_level)} total item level`,
    gate.key_name !== null &&
      gate.guard_name !== null &&
      `${gate.guard_name} must be dead`,
    gate.key_name !== null &&
      gate.everyone_needs_key &&
      "everyone needs the key",
  ]);
}

export function describeTrap(trap: ZoneTrap) {
  if (trap.type === "disarmable") return "A Rogue or Bard disarms it";
  if (trap.type === "wall_trap" && trap.fire_interval !== null)
    return `Fires every ${trap.fire_interval} seconds`;
  if (trap.damage_per_second === null) return "Hurts while you stand in it";
  return list([
    `${formatNumber(trap.damage_per_second)} ${trap.damage_type} damage per second`,
    trap.companion_damage_per_second !== null &&
      `${formatNumber(trap.companion_damage_per_second)} to mercenaries and companions`,
  ]);
}

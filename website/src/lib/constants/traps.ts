export type TrapType = "disarmable" | "dangerous_ground" | "wall_trap";

/** What dangerous ground deals each second, before resist. Null for other traps. */
export interface TrapDamage {
  damage_per_second: number | null;
  /** What a mercenary or combat pet takes instead. Null if it takes the same. */
  companion_damage_per_second: number | null;
  damage_type: string | null;
}

/** Display labels for the three trap kinds exported by TrapExporter. */
export const TRAP_TYPE_LABELS: Record<TrapType, string> = {
  disarmable: "Disarmable Trap",
  dangerous_ground: "Dangerous Ground",
  wall_trap: "Wall Trap",
};

/** Visitor-facing mechanics summary for each exported trap kind. */
export const TRAP_TYPE_DESCRIPTIONS: Record<TrapType, string> = {
  disarmable: "A disarmable trap triggers when you step on it.",
  dangerous_ground:
    "The hazard triggers once per second while you stand in its area.",
  wall_trap: "The wall trap fires into its area and can damage you inside.",
};

/** Names a trap by its effect, because the game's own trap names are internal. */
export function trapMapName(
  trap: { effect_skill_name: string | null; teleport_zone_name: string | null },
  zoneName: string,
): string {
  const effect =
    trap.effect_skill_name ??
    (trap.teleport_zone_name && `Teleport to ${trap.teleport_zone_name}`);
  return `${effect ?? "Trap"} in ${zoneName}`;
}

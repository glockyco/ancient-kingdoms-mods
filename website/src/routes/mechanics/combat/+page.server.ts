import { queryOne } from "#lib/db.server.ts";
import { rageCost } from "#lib/skills/skill-scaling.ts";
import { linearAt, requireLinearValue } from "#lib/utils/linear-value.ts";

export function load() {
  const skill = queryOne<{
    max_level: number;
    energy_cost: string;
    energy_cost_reduction: number;
    damage_percent: string;
    armor_penetration: number;
  }>(
    "SELECT max_level,energy_cost,energy_cost_reduction,damage_percent,armor_penetration FROM skills WHERE id = 'shadowstrike'",
  );
  if (!skill) throw new Error("Missing Shadowstrike combat example");
  const energy = requireLinearValue(
    skill.energy_cost,
    "Shadowstrike Rage cost",
  );
  const damage = requireLinearValue(
    skill.damage_percent,
    "Shadowstrike Attack Power",
  );
  return {
    penetration: skill.armor_penetration,
    ranks: Array.from({ length: skill.max_level }, (_, i) => ({
      level: i + 1,
      rage: rageCost(linearAt(energy, i + 1), skill.energy_cost_reduction),
      multiplier: linearAt(damage, i + 1),
    })),
  };
}

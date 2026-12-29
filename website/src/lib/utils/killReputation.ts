import { formatNumber, formatRange } from "#lib/utils/format.ts";
import { rangeOf } from "#lib/utils/respawn.ts";
import { iround } from "#lib/calculation/unity-math.ts";

export type KillReputationDirection = "improve" | "decrease";

/**
 * One reputation change applied on kill: a direction, the magnitude shared by
 * every faction in the group, and the factions it affects. The amount is
 * uniform within a direction, so one creature gives at most one improve and one
 * decrease effect.
 */
export interface KillReputationEffect {
  direction: KillReputationDirection;
  /** Unsigned amount or level range, e.g. "174" or "15-21"; the caller adds the sign. */
  amount: string;
  /** Unsigned bounds for sorting without parsing display text. */
  amount_min: number;
  amount_max: number;
  factions: string[];
  /** The zones where the kill has this effect. Only set if it differs between zones. */
  zones?: string[];
  /** Whether other spawns of the monster don't have this effect. */
  someSpawns?: boolean;
}

/** The values of one spawn or summon that a kill's reputation depends on. */
export interface KilledCreature {
  level: number;
  /** Exported Monster.health.max value used by GetFactionGain. */
  health: number;
  improve_faction: string[];
  decrease_faction: string[];
}

interface MonsterKillReputationInput {
  creatures: readonly KilledCreature[];
  is_boss: boolean;
  is_elite: boolean;
}

interface NpcKillReputationInput {
  level: number;
  is_notable: boolean;
  /** Blocks every hit, so the NPC can never be killed. */
  invincible: boolean;
  improve_faction: string[];
  decrease_faction: string[];
}

// Monster faction changes use the slain monster's level and exported max health.
// Improve adds (level + round(max health / 2000)) * rank factor. Decrease uses
// only level. Fractional results (normal-rank loss is level * 0.75) are kept
// exactly as the game adds them to the faction value, so up to two decimals are
// shown.

/**
 * Reputation changed per kill for a monster, formatted as a range across its
 * creatures.
 *
 * Source: server-scripts/Monster.cs:GetFactionGain,GetFactionLoss (formula),
 * Monster.cs:OnDeath (party/solo reward application).
 * Improve adds (level.current + Mathf.RoundToInt(maxHealth / 2000)) *
 * (boss 20 / elite 10 / normal 1), where maxHealth excludes the multiplayer
 * health bonus; decrease subtracts level.current *
 * (boss 2 / elite 1 / normal 0.75).
 */
function monsterReputationAmount(
  monster: MonsterKillReputationInput,
  creatures: readonly KilledCreature[],
  direction: KillReputationDirection,
): Pick<KillReputationEffect, "amount" | "amount_min" | "amount_max"> {
  const amounts = creatures.map(({ level, health }) =>
    direction === "improve"
      ? (level + iround(health / 2000)) *
        (monster.is_boss ? 20 : monster.is_elite ? 10 : 1)
      : level * (monster.is_boss ? 2 : monster.is_elite ? 1 : 0.75),
  );
  const { min, max } = rangeOf(amounts);
  return {
    amount:
      min === max
        ? formatNumber(min, { decimals: 2 })
        : formatRange(
            formatNumber(min, { decimals: 2 }),
            formatNumber(max, { decimals: 2 }),
          ),
    amount_min: min,
    amount_max: max,
  };
}

/** One effect per direction and range. Factions that the same spawns affect share an effect. */
export function monsterKillReputation(
  monster: MonsterKillReputationInput,
): KillReputationEffect[] {
  return (["improve", "decrease"] as const).flatMap((direction) => {
    const byFaction = new Map<string, KilledCreature[]>();
    for (const creature of monster.creatures)
      for (const faction of creature[`${direction}_faction`])
        byFaction.set(faction, [...(byFaction.get(faction) ?? []), creature]);
    return [...Map.groupBy(byFaction, ([, creatures]) => creatures.length)]
      .flatMap(([, factions]) => {
        const groups: [string[], KilledCreature[]][] = [];
        for (const [faction, creatures] of factions) {
          const group = groups.find(([, others]) =>
            others.every((creature, index) => creature === creatures[index]),
          );
          if (group) group[0].push(faction);
          else groups.push([[faction], creatures]);
        }
        return groups;
      })
      .sort((a, b) => b[1].length - a[1].length)
      .map(([factions, creatures]) => ({
        direction,
        ...monsterReputationAmount(monster, creatures, direction),
        factions,
        ...(creatures.length < monster.creatures.length
          ? { someSpawns: true }
          : {}),
      }));
  });
}

/**
 * Reputation changed per kill for an NPC. An invincible NPC cannot be killed,
 * so it changes no reputation.
 *
 * Source: server-scripts/Npc.cs:OnDeath (party) / Npc.cs:CanAttack (solo).
 * Improve adds level.current * 1.5, multiplied by 60 for a notable NPC.
 * Decrease subtracts level.current * 5.
 * Source: server-scripts/Combat.cs:DealDamageAt — every hit on an invincible target is blocked.
 */
export function npcKillReputation(
  npc: NpcKillReputationInput,
): KillReputationEffect[] {
  if (npc.invincible) return [];
  const effects: KillReputationEffect[] = [];
  const gain = npc.level * 1.5 * (npc.is_notable ? 60 : 1);
  const loss = npc.level * 5;
  if (npc.improve_faction.length > 0) {
    effects.push({
      direction: "improve",
      amount: formatNumber(gain, { decimals: 2 }),
      amount_min: gain,
      amount_max: gain,
      factions: npc.improve_faction,
    });
  }
  if (npc.decrease_faction.length > 0) {
    effects.push({
      direction: "decrease",
      amount: formatNumber(loss, { decimals: 2 }),
      amount_min: loss,
      amount_max: loss,
      factions: npc.decrease_faction,
    });
  }
  return effects;
}

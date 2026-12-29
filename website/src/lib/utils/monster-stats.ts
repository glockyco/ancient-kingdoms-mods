import { addF32, clamp, multiplyF32 } from "#lib/calculation/unity-math.ts";
import { perPoint } from "#lib/calculation/attribute-rules.ts";
import { STATS } from "#lib/generated/stat-vocabulary.ts";

// monster-stats.ts — Pure stat math for a monster or NPC spawn.
// Source citations refer to Ancient Kingdoms server-scripts/*.cs.

const blockPerArmorClass = perPoint("block_chance", "armor_class");

/**
 * A linear curve read at a level, which is how the engine stores a per-level stat.
 *
 * Source: server-scripts/LinearInt.cs:Get — baseValue + bonusPerLevel * (level - 1).
 * Source: server-scripts/LinearFloat.cs:Get — the same shape for a float curve.
 */
export function statAtLevel(
  base: number,
  perLevel: number,
  level: number,
): number {
  return base + perLevel * (level - 1);
}

/**
 * The block chance the engine actually rolls against.
 *
 * The base curve is only part of it. Defense contributes as well, so a spawn variant with
 * the same curve and more defense blocks more often, and the result is capped. Reporting
 * the base curve alone understates a high-defense spawn badly: the level 55 training dummy
 * carries 1000 defense, which is 10 points of block chance against a base of 6.4.
 *
 * Source: server-scripts/Combat.cs:blockChance.
 */
export function effectiveBlockChance(args: {
  base: number;
  perLevel: number;
  level: number;
  defense: number;
}): number {
  const fromCurve = addF32(
    args.base,
    multiplyF32(args.perLevel, args.level - 1),
  );
  return clamp(
    addF32(fromCurve, multiplyF32(args.defense, blockPerArmorClass)),
    0,
    STATS.block_chance.max!,
  );
}

import {
  PROFESSION_MECHANICS,
  thresholdedDamageReduction,
} from "#lib/data/professions/mechanics.ts";

// Source: server-scripts/Database.cs:CalculateSlayerLevelForAccount — each account kill contributes 0.02 percentage points up to 50 per target.
export const KILLS_PER_PERCENT = 50;
export const KILL_LIMIT = 50;

/**
 * Estimate from aggregate counts. Individual target counts and iteration order
 * are unavailable here. Count whole kills before dividing so 500 credited
 * kills display as 10%, without rounding an intermediate float below 10%.
 */
export function slayerMastery(cappedTargets: number, otherKills: number) {
  const count = cappedTargets * KILL_LIMIT + otherKills;
  return { count, total: Math.min(count / (KILLS_PER_PERCENT * 100), 1) };
}

// Source: server-scripts/Combat.cs:DealDamageAt — reduction starts at 10% and the amount removed is rounded up before armor.
export function slayerReduction(masteryPercent: number) {
  return thresholdedDamageReduction(
    PROFESSION_MECHANICS.slayer.damageReduction,
    masteryPercent,
  );
}

import type { GatheringOdds } from "#lib/acquisition/gathering.ts";
import { QUALITY_NAMES } from "#lib/constants/quality.ts";
import {
  PROFESSION_MECHANICS,
  rawTierSuccessChance,
} from "#lib/data/professions/mechanics.ts";
import { formatPercent, formatRange } from "./format";

const GATHERING_SKILLS = {
  mining: { name: "Mining", tool: "pickaxe" },
  herbalism: { name: "Herbalism", tool: null },
  fishing: { name: "Fishing", tool: "fishing rod" },
} as const;
export type GatheringSkill = keyof typeof GATHERING_SKILLS;

/** The lowest whole skill percentage at which the game accepts an attempt with this tool. */
// Source: server-scripts/GatherItem.cs:OnInteractServer,OnInteractFishServer — the game refuses a plant below a 10% success chance, and a mineral or fishing spot below 20%.
// Source: server-scripts/Utils.cs:GetSuccessProbMining — a pickaxe's miningSuccessBonus adds to the chance.
export function minimumSkill(
  skill: GatheringSkill,
  tier: number,
  toolQuality = 0,
  toolBonus = 0,
): number {
  const rule = PROFESSION_MECHANICS[skill].success;
  let percent = 0;
  while (
    percent < 100 &&
    rawTierSuccessChance(rule, tier, percent, toolQuality) + toolBonus <
      rule.floor
  )
    percent++;
  return percent;
}

export function skillNeed(
  skill: GatheringSkill,
  percent: number,
  toolQuality = 0,
): string {
  const { name, tool } = GATHERING_SKILLS[skill];
  if (!tool) return `Needs ${percent}% ${name}`;
  const quality = QUALITY_NAMES[toolQuality];
  const article = /^[AEIOU]/.test(quality) ? "an" : "a";
  return `Needs ${percent}% ${name} with ${article} ${quality} ${tool}`;
}

export function gatheringPercent(value: number | null): string {
  if (value === null) return "Unknown";
  if (value > 0 && value < 0.0005) return "under 0.1%";
  if (value < 1 && value >= 0.9995) return "over 99.9%";
  return formatPercent(value, { decimals: 1, trailingZeros: true });
}
export function gatheringRange(min: number | null, max: number | null) {
  if (min === null || max === null) return "Unknown";
  const low = gatheringPercent(min),
    high = gatheringPercent(max);
  return low === high ? low : formatRange(low, high);
}
export function gatheringLabel(odds: GatheringOdds) {
  switch (odds.kind) {
    case "fishing":
      return gatheringRange(odds.min, odds.max) + " per cast";
    case "radiant":
      return (
        gatheringRange(odds.min, odds.max) +
        ` per attempt at ${formatRange(0, "100%")} Radiant Seeker`
      );
    case "fixed":
      return (
        gatheringPercent(odds.attempt) +
        " per attempt" +
        (odds.questOnly ? ", only during its quest" : "")
      );
    default: {
      const attempt =
        odds.minimumSkill > 0
          ? skillNeed(odds.kind, odds.minimumSkill)
          : gatheringPercent(odds.attempt) +
            " per attempt (" +
            (odds.kind === "mining"
              ? "0% Mining, Common pickaxe"
              : "0% Herbalism") +
            ")";
      return attempt + ". " + gatheringPercent(odds.reward) + " on success.";
    }
  }
}

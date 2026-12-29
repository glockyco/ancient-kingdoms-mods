import {
  PROFESSION_MECHANICS,
  isEffortlessAtTier,
  rawTierSuccessChance,
  skillFraction,
  skillGainChance,
} from "../data/professions/mechanics";

const mechanics = PROFESSION_MECHANICS.fishing;

export interface FishingSuccessParams {
  rodQuality: number;
  fishingPercent: number;
  spotTier: number;
}

export interface FishDropParams {
  configuredDropRate: number;
  fishCountAtSpot: number;
  fishingPercent: number;
  fishermanCostumePieces: number;
}

export interface FishPoolItem {
  itemId: string;
  itemName: string;
  quality: number;
  tooltipHtml: string | null;
}

export interface FishOutcomeSpotDrop extends FishPoolItem {
  probability: number;
}

export type FishingOutcomeRow =
  | (FishPoolItem & {
      kind: "primary_fish" | "fallback_fish";
      chancePerBite: number;
    })
  | {
      kind: "trash" | "escape";
      label: string;
      chancePerBite: number;
    };

export interface FishingOutcomeRowsParams {
  spotDrops: FishOutcomeSpotDrop[];
  fishPoolsByQuality: Record<number, FishPoolItem[] | undefined>;
  fishingPercent: number;
  fishermanCostumePieces: number;
  spotTier: number;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function normalizeChance(value: number): number {
  return Math.round(value * 1_000_000_000_000) / 1_000_000_000_000;
}

function fishingLevelFraction(fishingPercent: number): number {
  return skillFraction(fishingPercent);
}

const FISHING_SUCCESS_FLOOR = mechanics.success.floor;

// Source: server-scripts/Utils.cs:GetSuccessProbFishing — GetSuccessProbFishing.
// Source: server-scripts/GatherItem.cs:OnInteractFishServer — values below 0.2 show "Your Fishing skill is too low to fish here." and do not fish.
export function fishingSpotSuccessChance({
  rodQuality,
  fishingPercent,
  spotTier,
}: FishingSuccessParams): number {
  const chance = rawTierSuccessChance(
    mechanics.success,
    spotTier,
    fishingPercent,
    rodQuality,
  );

  const clamped = clamp01(chance);
  return clamped < FISHING_SUCCESS_FLOOR ? 0 : normalizeChance(clamped);
}

// Source: server-scripts/GatherItem.cs:OnInteractFishServer — one random fish drop is selected, then probability is drop probability + Fishing/2 + 2 pp per Fisherman costume piece.
export function fishDropChancePerSuccessfulHook({
  configuredDropRate,
  fishCountAtSpot,
  fishingPercent,
  fishermanCostumePieces,
}: FishDropParams): number {
  if (fishCountAtSpot <= 0) return 0;

  const skill = fishingLevelFraction(fishingPercent);
  const costumeBonus = Math.max(0, fishermanCostumePieces) * 0.02;
  const selectedFishChance = clamp01(
    configuredDropRate + skill / 2 + costumeBonus,
  );
  return selectedFishChance / fishCountAtSpot;
}

// Source: server-scripts/GatherItem.cs:OnInteractFishServer — mastery gain chance is Lerp(0.65, 0.1, Fishing²), with low-tier caps.
export function fishingMasteryGainChance({
  fishingPercent,
  spotTier,
}: Pick<FishingSuccessParams, "fishingPercent" | "spotTier">): number {
  const skill = fishingLevelFraction(fishingPercent);

  if (skill >= 1) return 0;
  if (isEffortlessAtTier(mechanics.effortless, spotTier, fishingPercent)) {
    return 0;
  }

  return skillGainChance(mechanics.skillGain, fishingPercent);
}

// Source: server-scripts/GatherItem.cs:OnInteractFishServer — Random.Range(1, 4) divided by the
// catch chance times 5000. Unity's int upper bound is exclusive, so 1-3.
export function fishingMasteryGainRange(successChance: number): {
  min: number;
  max: number;
} {
  if (successChance <= 0) return { min: 0, max: 0 };

  return {
    min:
      (mechanics.skillGain.range[0] /
        (successChance * mechanics.skillGain.divisor)) *
      100,
    max:
      (mechanics.skillGain.range[1] /
        (successChance * mechanics.skillGain.divisor)) *
      100,
  };
}

// Source: server-scripts/GatherItem.cs:OnInteractFishServer — fishing XP by levelItem.
export function fishingExperienceForTier(spotTier: number): number {
  switch (spotTier) {
    case 1:
      return 150;
    case 2:
      return 750;
    case 3:
      return 4000;
    case 4:
      return 10000;
    default:
      return 15;
  }
}

// Source: server-scripts/GatherItem.cs:TryGatherItem — click window length per tier (seconds).
export function fishingClickWindowSeconds(spotTier: number): number {
  switch (spotTier) {
    case 0:
      return 2.0;
    case 1:
      return 1.5;
    case 2:
      return 1.0;
    default:
      return 0.75;
  }
}

// Source: server-scripts/Player.cs:UserCode_CmdFishing__NetworkIdentity — TargetRpcSetFishWindow(Random.Range(3, 8)) (int upper bound exclusive).
export function fishingCastDelaySecondsRange(): { min: number; max: number } {
  return { min: 3, max: 7 };
}

export interface FishOutcomeParams {
  spotDrops: Array<{ probability: number }>;
  fishingPercent: number;
  fishermanCostumePieces: number;
  spotTier: number;
}

function averageSelectedFishChance({
  spotDrops,
  fishingPercent,
  fishermanCostumePieces,
}: FishOutcomeParams): number {
  if (spotDrops.length === 0) return 0;
  const skill = fishingLevelFraction(fishingPercent);
  const costumeBonus = Math.max(0, fishermanCostumePieces) * 0.02;
  const totalCappedP = spotDrops.reduce(
    (acc, drop) => acc + clamp01(drop.probability + skill / 2 + costumeBonus),
    0,
  );
  return totalCappedP / spotDrops.length;
}

// Source: server-scripts/GatherItem.cs:OnInteractFishServer — fallback split after a failed primary
// configured-fish roll, by spot level (levelItem). Of the (1 − A) failed mass, each tier
// awards trash / a random lower-quality fish / nothing (escape). Rates per tier sum to 1;
// tiers beyond 3 have no in-game fallback.
function failedPrimaryFallbackRates(spotTier: number): {
  trash: number;
  lowerTierFish: number;
  escape: number;
} {
  switch (spotTier) {
    case 0:
      return { trash: 0.3, lowerTierFish: 0, escape: 0.7 };
    case 1:
      return { trash: 0.1, lowerTierFish: 0.45, escape: 0.45 };
    case 2:
      return { trash: 0, lowerTierFish: 0.75, escape: 0.25 };
    case 3:
      return { trash: 0, lowerTierFish: 0.9, escape: 0.1 };
    default:
      return { trash: 0, lowerTierFish: 0, escape: 0 };
  }
}

export function fishTrashChancePerHook(params: FishOutcomeParams): number {
  if (params.spotDrops.length === 0) return 0;
  const failedMass = 1 - averageSelectedFishChance(params);
  return failedPrimaryFallbackRates(params.spotTier).trash * failedMass;
}

// Source: server-scripts/GatherItem.cs:OnInteractFishServer — higher-tier spots also award a random
// lower-quality fish (uniform from the tier's quality pool) when the primary roll fails.
export function fishLowerTierFishChancePerHook(
  params: FishOutcomeParams,
): number {
  if (params.spotDrops.length === 0) return 0;
  const failedMass = 1 - averageSelectedFishChance(params);
  return failedPrimaryFallbackRates(params.spotTier).lowerTierFish * failedMass;
}

export function fishEscapeChancePerHook(params: FishOutcomeParams): number {
  if (params.spotDrops.length === 0) return 0;
  const failedMass = 1 - averageSelectedFishChance(params);
  return failedPrimaryFallbackRates(params.spotTier).escape * failedMass;
}

export function fishFallbackPoolForSpotTier(
  spotTier: number,
  fishPoolsByQuality: Record<number, FishPoolItem[] | undefined>,
): FishPoolItem[] {
  const result: FishPoolItem[] = [];
  for (let quality = 0; quality < spotTier; quality += 1) {
    result.push(...(fishPoolsByQuality[quality] ?? []));
  }
  return result;
}

export function fishOutcomeRowsForSpot({
  spotDrops,
  fishPoolsByQuality,
  fishingPercent,
  fishermanCostumePieces,
  spotTier,
}: FishingOutcomeRowsParams): FishingOutcomeRow[] {
  const shared = {
    spotDrops,
    fishingPercent,
    fishermanCostumePieces,
    spotTier,
  };
  const primaryRows: FishingOutcomeRow[] = spotDrops.map((drop) => ({
    kind: "primary_fish",
    itemId: drop.itemId,
    itemName: drop.itemName,
    quality: drop.quality,
    tooltipHtml: drop.tooltipHtml,
    chancePerBite: fishDropChancePerSuccessfulHook({
      configuredDropRate: drop.probability,
      fishCountAtSpot: spotDrops.length,
      fishingPercent,
      fishermanCostumePieces,
    }),
  }));

  const lowerTierPool = fishFallbackPoolForSpotTier(
    spotTier,
    fishPoolsByQuality,
  );
  const lowerTierTotal = fishLowerTierFishChancePerHook(shared);
  const fallbackRows: FishingOutcomeRow[] = lowerTierPool.map((fish) => ({
    kind: "fallback_fish",
    ...fish,
    chancePerBite:
      lowerTierPool.length > 0 ? lowerTierTotal / lowerTierPool.length : 0,
  }));

  return [
    ...primaryRows,
    ...fallbackRows,
    {
      kind: "trash",
      label: "Trash Catch",
      chancePerBite: fishTrashChancePerHook(shared),
    },
    {
      kind: "escape",
      label: "Fish Escapes",
      chancePerBite: fishEscapeChancePerHook(shared),
    },
  ];
}

// Source: server-scripts/GatherItem.cs:OnInteractFishServer — fishing needs success >= 0.2.
// Smallest Fishing skill (percent) at which the given rod clears that floor.
export function lowestCatchableSkillPercent(
  rodQuality: number,
  spotTier: number,
): number {
  const index = Math.min(
    Math.max(spotTier, 0),
    mechanics.success.tiers.length - 1,
  );
  const { constant, toolFactor, skillFactor } = mechanics.success.tiers[index];
  const base = constant + toolFactor * rodQuality;
  if (base >= FISHING_SUCCESS_FLOOR) return 0;
  if (skillFactor <= 0) return 100;
  return clamp01((FISHING_SUCCESS_FLOOR - base) / skillFactor) * 100;
}

/** Explains the two setups of `castScenarios`, for display beside a fishing range. */
export const FISHING_RANGE_ASSUMPTIONS =
  "These odds compare two setups, listed from lower to higher chance. One uses the minimum rod and skill for this spot. The other uses the best rod, 100% Fishing and the full Fisherman set. Other setups can give different odds.";

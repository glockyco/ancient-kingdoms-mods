import { numeric } from "./queries";
import type { DataRow, MarketDrawAssumptions, MarketRange } from "./types";

export interface MarketDrawScenario {
  readonly assumptions: MarketDrawAssumptions;
  listChance(list: DataRow): number;
  expectedHours(lotChance: number): number | null;
}

export function marketStallName(index: number): string {
  return `Milldenn Market Stall ${index + 1}`;
}

// Source: server-scripts/MilldennMarketGoods.cs:RollFind — the two finds share one time-dependent roll with successive thresholds.
// Source: server-scripts/MilldennMarketGoods.cs:Draw — empty find lists fall through to a weighted choice among non-empty shelves.
export function marketDrawScenario(
  definition: DataRow,
  lists: readonly DataRow[],
  stalls: readonly DataRow[],
): MarketDrawScenario {
  const min = numeric(definition, "lot_seconds_min", definition.id)!;
  const max = numeric(definition, "lot_seconds_max", definition.id)!;
  const cap = numeric(definition, "find_dt_max_seconds", definition.id)!;
  const timeConstant = numeric(
    definition,
    "find_time_constant_seconds",
    definition.id,
  )!;
  const factor = numeric(definition, "market_find_factor", definition.id)!;
  let findChance = 0;
  let marketFindChance = 0;
  for (let seconds = min; seconds <= max; seconds++) {
    const p = -Math.expm1(-Math.min(seconds, cap) / timeConstant);
    findChance += p;
    marketFindChance += Math.min(1, factor * p) - p;
  }
  const times = max - min + 1;
  findChance /= times;
  marketFindChance /= times;

  let shelfWeight = 0;
  let hasFinds = false;
  let hasMarketFinds = false;
  for (const list of lists) {
    if (!list.item_count) continue;
    if (list.kind === "shelf") shelfWeight += numeric(list, "weight", list.id)!;
    else if (list.kind === "finds") hasFinds = true;
    else if (list.kind === "market_finds") hasMarketFinds = true;
  }
  if (!hasFinds) findChance = 0;
  if (!hasMarketFinds) marketFindChance = 0;
  const shelfChance = 1 - findChance - marketFindChance;
  const expectedStaffedStalls = stalls.reduce(
    (sum, stall) => sum + numeric(stall, "staffed_probability", stall.id)!,
    0,
  );
  const lotsPerHour = (3600 / ((min + max) / 2)) * expectedStaffedStalls;
  return {
    assumptions: {
      timing: "no_purchases",
      lotSeconds: { min, max },
      expectedStaffedStalls,
      independentLots: false,
    },
    listChance(list: DataRow): number {
      if (!list.item_count) return 0;
      if (list.kind === "finds") return findChance;
      if (list.kind === "market_finds") return marketFindChance;
      return (shelfChance * numeric(list, "weight", list.id)!) / shelfWeight;
    },
    expectedHours(lotChance: number): number | null {
      const lotsWithItemPerHour = lotChance * lotsPerHour;
      return lotsWithItemPerHour > 0 ? 1 / lotsWithItemPerHour : null;
    },
  };
}

// Source: server-scripts/MilldennMarketGoods.cs:Draw — cap the rolled quantity at maxStack and round the lot price up to whole gold.
export function marketLotQuantity(
  roll: MarketRange,
  maxStack: number,
): MarketRange {
  return {
    min: Math.min(roll.min, maxStack),
    max: Math.min(roll.max, maxStack),
  };
}

export function marketLotPrice(
  buyPrice: number,
  quantity: MarketRange,
  definition: DataRow,
): MarketRange {
  const minPercent = numeric(definition, "price_percent_min", definition.id)!;
  const maxPercent = numeric(definition, "price_percent_max", definition.id)!;
  return {
    min: Math.ceil((buyPrice * quantity.min * minPercent) / 100),
    max: Math.ceil((buyPrice * quantity.max * maxPercent) / 100),
  };
}

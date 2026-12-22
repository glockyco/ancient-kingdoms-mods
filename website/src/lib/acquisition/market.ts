import { numeric } from "./queries";
import type { DataRow, MarketDrawAssumptions, MarketRange } from "./types";

export interface MarketDrawScenario {
  readonly assumptions: MarketDrawAssumptions;
  /** The chance that one restock of one stall offers a lot from this list. */
  listChance(list: DataRow): number;
  /** Hours until a stall offers something whose chance per restock is given. */
  expectedHours(stockChance: number): number | null;
}

export function marketStallName(index: number): string {
  return `Milldenn Market Stall ${index + 1}`;
}

interface Shelf {
  readonly id: string;
  readonly category: number;
  readonly weight: number;
  readonly firstLotOnly: boolean;
}

/**
 * How often each shelf adds a lot to a restock that already holds `taken` lots
 * and has used the categories in `used`, filling `size` lots in total.
 */
function shelfInclusion(
  shelves: readonly Shelf[],
  size: number,
  taken: number,
  used: number,
): Map<string, number> {
  const inclusion = new Map<string, number>();
  const visit = (position: number, mask: number, weight: number): void => {
    if (position >= size) return;
    const eligible = shelves.filter(
      (shelf) =>
        (mask & (1 << shelf.category)) === 0 &&
        (position === 0 || !shelf.firstLotOnly),
    );
    const total = eligible.reduce((sum, shelf) => sum + shelf.weight, 0);
    for (const shelf of eligible) {
      const chance = (weight * shelf.weight) / total;
      inclusion.set(shelf.id, (inclusion.get(shelf.id) ?? 0) + chance);
      visit(position + 1, mask | (1 << shelf.category), chance);
    }
  };
  visit(taken, used, 1);
  return inclusion;
}

// Source: server-scripts/MilldennMarketGoods.cs:TryOffer — the finds share one time-dependent roll with successive thresholds, and the lowest 5% of the boss interval offers a dungeon find when that list has items.
// Source: server-scripts/MilldennMarketGoods.cs:Advance — a restock holds 3 to 5 lots: a find first, then weighted shelves of unused categories. A find uses up the equipment category, and epic equipment is offered only as the first lot.
export function marketDrawScenario(
  definition: DataRow,
  lists: readonly DataRow[],
  stalls: readonly DataRow[],
): MarketDrawScenario {
  const id = definition.id;
  const min = numeric(definition, "stock_seconds_min", id)!;
  const max = numeric(definition, "stock_seconds_max", id)!;
  const cap = numeric(definition, "find_dt_max_seconds", id)!;
  const timeConstant = numeric(definition, "find_time_constant_seconds", id)!;
  const factor = numeric(definition, "market_find_factor", id)!;
  const dungeonShare = numeric(definition, "dungeon_find_share", id)!;
  const findCategory = numeric(definition, "find_blocks_category", id)!;
  const lotsMin = numeric(definition, "stock_lots_min", id)!;
  const lotsMax = numeric(definition, "stock_lots_max", id)!;

  const stocked = (kind: string) =>
    lists.some((list) => list.kind === kind && Number(list.item_count) > 0);
  const hasBoss = stocked("finds");
  const hasDungeon = stocked("dungeon_finds");
  const hasMarket = stocked("market_finds");

  // The time since the last restock is that restock's duration.
  let boss = 0;
  let dungeon = 0;
  let market = 0;
  for (let seconds = min; seconds <= max; seconds++) {
    const p = -Math.expm1(-Math.min(seconds, cap) / timeConstant);
    const dungeonPart = hasDungeon ? dungeonShare * p : 0;
    dungeon += dungeonPart;
    if (hasBoss) boss += p - dungeonPart;
    if (hasMarket) market += Math.min(1, factor * p) - p;
  }
  const times = max - min + 1;
  boss /= times;
  dungeon /= times;
  market /= times;
  const findChance = boss + dungeon + market;

  const shelves: Shelf[] = lists
    .filter((list) => list.kind === "shelf" && Number(list.item_count) > 0)
    .map((list) => ({
      id: String(list.id),
      category: numeric(list, "category", list.id)!,
      weight: numeric(list, "weight", list.id)!,
      firstLotOnly: Boolean(list.first_lot_only),
    }));
  const shelfChance = new Map<string, number>();
  const sizes = lotsMax - lotsMin + 1;
  for (let size = lotsMin; size <= lotsMax; size++) {
    for (const [weight, inclusion] of [
      [1 - findChance, shelfInclusion(shelves, size, 0, 0)],
      [findChance, shelfInclusion(shelves, size, 1, 1 << findCategory)],
    ] as const)
      for (const [shelf, chance] of inclusion)
        shelfChance.set(
          shelf,
          (shelfChance.get(shelf) ?? 0) + (weight * chance) / sizes,
        );
  }

  const expectedStaffedStalls = stalls.reduce(
    (sum, stall) => sum + numeric(stall, "staffed_probability", stall.id)!,
    0,
  );
  const stocksPerHour = (3600 / ((min + max) / 2)) * expectedStaffedStalls;
  return {
    assumptions: {
      timing: "no_purchases",
      stockSeconds: { min, max },
      expectedStaffedStalls,
      independentLots: false,
    },
    listChance(list: DataRow): number {
      if (!list.item_count) return 0;
      if (list.kind === "finds") return boss;
      if (list.kind === "dungeon_finds") return dungeon;
      if (list.kind === "market_finds") return market;
      return shelfChance.get(String(list.id)) ?? 0;
    },
    expectedHours(stockChance: number): number | null {
      const stocksWithItemPerHour = stockChance * stocksPerHour;
      return stocksWithItemPerHour > 0 ? 1 / stocksWithItemPerHour : null;
    },
  };
}

// Source: server-scripts/MilldennMarketGoods.cs:MakeLot — cap the rolled quantity at maxStack and round the lot price up to whole gold.
export function marketLotQuantity(
  roll: MarketRange,
  maxStack: number,
): MarketRange {
  return {
    min: Math.min(roll.min, maxStack),
    max: Math.min(roll.max, maxStack),
  };
}

// Source: server-scripts/MilldennMarketGoods.cs:MakeLot — a dungeon find costs a fixed multiple of the price, other lots a rolled percentage.
export function marketLotPrice(
  buyPrice: number,
  quantity: MarketRange,
  definition: DataRow,
  list: DataRow,
): MarketRange {
  if (list.price_multiplier !== null && list.price_multiplier !== undefined) {
    const fixed = numeric(list, "price_multiplier", list.id)!;
    return { min: buyPrice * fixed, max: buyPrice * fixed };
  }
  const minPercent = numeric(definition, "price_percent_min", definition.id)!;
  const maxPercent = numeric(definition, "price_percent_max", definition.id)!;
  return {
    min: Math.ceil((buyPrice * quantity.min * minPercent) / 100),
    max: Math.ceil((buyPrice * quantity.max * maxPercent) / 100),
  };
}

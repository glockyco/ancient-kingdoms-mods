import { formatDuration, formatPercent } from "#lib/utils/format.ts";

/** Reader-facing names of the market's lists, keyed by exported list id. */
export const MARKET_LIST_NAMES: Readonly<Record<string, string>> = {
  potions: "Potions and Elixirs",
  plants: "Plants",
  ores: "Ores",
  gems: "Gems",
  equipment_quality_0: "Common Equipment",
  equipment_quality_1: "Uncommon Equipment",
  equipment_quality_2: "Magic Equipment",
  equipment_quality_3: "Epic Equipment",
  provisions: "Food and Drink",
  sundries: "Sundries",
  finds: "Boss Equipment",
  dungeon_finds: "Temple of Valaark and Old Valorath Equipment",
  market_finds: "Market-Only Items",
};

export const MARKET_PAGE = "/mechanics/milldenn-market";

/** The anchor of a list on the market page. */
export function marketListId(listId: string): string {
  return `stock-${listId.replaceAll("_", "-")}`;
}

/** The market page's section that lists a list's items. */
export function marketListHref(listId: string): string {
  return `${MARKET_PAGE}#${marketListId(listId)}`;
}

/**
 * A chance per restock: one decimal from 1%, two significant digits below it, so the
 * rare lists keep a figure that a fixed number of decimals would round to 0.
 */
export function formatStockChance(chance: number): string {
  const percent = chance * 100;
  const decimals =
    percent >= 1 ? 1 : 1 - Math.floor(Math.log10(Math.max(percent, 1e-9)));
  return formatPercent(chance, { decimals, trailingZeros: true });
}

/** An average wait in market hours, rounded to the nearest minute. */
export function formatMarketWait(hours: number | null): string {
  if (hours === null) return "-";
  return formatDuration(Math.max(1, Math.round(hours * 60)) * 60);
}

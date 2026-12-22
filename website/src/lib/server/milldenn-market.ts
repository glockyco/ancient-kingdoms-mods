import type Database from "better-sqlite3";
import {
  marketDrawScenario,
  marketLotPrice,
  marketLotQuantity,
} from "#lib/acquisition/market.ts";
import type {
  DataRow,
  MarketListKind,
  MarketRange,
} from "#lib/acquisition/types.ts";
import { MARKET_LIST_NAMES } from "#lib/data/milldenn-market.ts";
import { getItemIconPaths } from "#lib/server/item-icon-paths.ts";

export interface MarketGood {
  id: string;
  name: string;
  quality: number;
  tooltipHtml: string | null;
  /** The item's normal shop price, per item. */
  buyPrice: number;
  quantity: MarketRange;
  price: MarketRange;
  /** The chance that one restock of one stall offers this item. */
  stockChance: number;
  averageWaitHours: number | null;
}

export interface MarketList {
  id: string;
  kind: MarketListKind;
  name: string;
  /** The chance that one restock of one stall offers a lot from this list. */
  stockChance: number;
  quantity: MarketRange;
  /** Until a stall offers any item of the list. */
  averageWaitHours: number | null;
  /** The wait for one item, when every item of the list has the same. */
  itemWaitHours: number | null;
  goods: MarketGood[];
}

export interface MarketStall {
  id: string;
  index: number;
  x: number;
  y: number;
  alwaysStaffed: boolean;
}

export interface MarketMap {
  path: string;
  width: number;
  height: number;
  /** The yards around the fountain that the map shows, north up. */
  left: number;
  top: number;
  widthYards: number;
  depthYards: number;
}

export interface MilldennMarket {
  priceMultiplier: MarketRange;
  stallCount: MarketRange;
  stockMinutes: MarketRange;
  stockLots: MarketRange;
  /** The fixed price multiple of a dungeon find. */
  dungeonPriceMultiplier: number | null;
  stalls: MarketStall[];
  lists: MarketList[];
  map: MarketMap | null;
  itemIconPaths: Record<string, string | null>;
}

const MARKET_ID = "milldenn_market";
// The pipeline crops this window around the fountain (MARKET_MAP_SIZE in zone_artwork.py).
const MAP_YARDS = { width: 64, depth: 36 };

/** The Milldenn Market's rules, stalls and stock, with each item's chance and wait. */
export function loadMilldennMarket(db: Database.Database): MilldennMarket {
  const definition = db
    .prepare("SELECT * FROM market_definitions WHERE id = ?")
    .get(MARKET_ID) as DataRow | undefined;
  if (!definition) throw new Error("Missing the Milldenn Market definition");
  const listRows = db
    .prepare(
      "SELECT * FROM market_lists WHERE market_id = ? ORDER BY list_order",
    )
    .all(MARKET_ID) as DataRow[];
  const stallRows = db
    .prepare(
      "SELECT * FROM market_stalls WHERE market_id = ? ORDER BY stall_index",
    )
    .all(MARKET_ID) as DataRow[];
  const scenario = marketDrawScenario(definition, listRows, stallRows);
  const goodRows = db
    .prepare(
      `SELECT li.list_id, i.id, i.name, i.quality, i.tooltip_html,
              i.buy_price, i.max_stack
         FROM market_list_items li
         JOIN market_lists l ON l.id = li.list_id
         JOIN items i ON i.id = li.item_id
        WHERE l.market_id = ?
        ORDER BY li.list_id, li.ordinal`,
    )
    .all(MARKET_ID) as Array<{
    list_id: string;
    id: string;
    name: string;
    quality: number;
    tooltip_html: string | null;
    buy_price: number;
    max_stack: number;
  }>;

  const lists: MarketList[] = listRows.map((row) => {
    const quantity = {
      min: row.quantity_min as number,
      max: row.quantity_max as number,
    };
    const stockChance = scenario.listChance(row);
    const entries = goodRows.filter((good) => good.list_id === row.id);
    // Source: server-scripts/MilldennMarketGoods.cs:Advance — a list draws each entry alike, so an item listed twice comes up twice as often.
    const multiplicity = new Map<string, number>();
    for (const entry of entries)
      multiplicity.set(entry.id, (multiplicity.get(entry.id) ?? 0) + 1);
    const goods = [...new Map(entries.map((entry) => [entry.id, entry]))]
      .map(([, entry]) => {
        const lot = marketLotQuantity(quantity, Math.max(1, entry.max_stack));
        const chance =
          (stockChance * multiplicity.get(entry.id)!) / entries.length;
        return {
          id: entry.id,
          name: entry.name,
          quality: entry.quality,
          tooltipHtml: entry.tooltip_html,
          buyPrice: entry.buy_price,
          quantity: lot,
          price: marketLotPrice(entry.buy_price, lot, definition, row),
          stockChance: chance,
          averageWaitHours: scenario.expectedHours(chance),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
    const itemWaitHours = goods.every(
      (good) => good.averageWaitHours === goods[0]?.averageWaitHours,
    )
      ? (goods[0]?.averageWaitHours ?? null)
      : null;
    return {
      id: row.id,
      kind: row.kind as MarketListKind,
      name: MARKET_LIST_NAMES[row.id] ?? row.id,
      stockChance,
      quantity,
      averageWaitHours: scenario.expectedHours(stockChance),
      itemWaitHours,
      goods,
    };
  });

  const map = db
    .prepare(
      `SELECT public_path, width, height FROM visual_assets
        WHERE domain = 'market' AND entity_id = ? AND kind = 'map'`,
    )
    .get(MARKET_ID) as
    { public_path: string; width: number; height: number } | undefined;
  const fountainX = definition.fountain_x as number;
  const fountainY = definition.fountain_y as number;

  return {
    priceMultiplier: {
      min: (definition.price_percent_min as number) / 100,
      max: (definition.price_percent_max as number) / 100,
    },
    stallCount: {
      min: definition.stall_count_min as number,
      max: definition.stall_count_max as number,
    },
    stockMinutes: {
      min: (definition.stock_seconds_min as number) / 60,
      max: (definition.stock_seconds_max as number) / 60,
    },
    stockLots: {
      min: definition.stock_lots_min as number,
      max: definition.stock_lots_max as number,
    },
    dungeonPriceMultiplier:
      (listRows.find((row) => row.kind === "dungeon_finds")
        ?.price_multiplier as number | null | undefined) ?? null,
    stalls: stallRows.map((row) => ({
      id: row.id,
      index: row.stall_index as number,
      x: row.position_x as number,
      y: row.position_y as number,
      alwaysStaffed: (row.staffed_probability as number) >= 1,
    })),
    lists,
    map: map
      ? {
          path: map.public_path,
          width: map.width,
          height: map.height,
          left: fountainX - MAP_YARDS.width / 2,
          top: fountainY + MAP_YARDS.depth / 2,
          widthYards: MAP_YARDS.width,
          depthYards: MAP_YARDS.depth,
        }
      : null,
    itemIconPaths: getItemIconPaths(
      db,
      goodRows.map((good) => good.id),
    ),
  };
}

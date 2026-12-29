import { getDb } from "#lib/db.server.ts";
import type Database from "better-sqlite3";
import { getItemIconPaths } from "#lib/server/item-icon-paths.ts";
import type { ItemSourceType } from "#lib/constants/source-types.ts";
import { HOUSE_CHEST_SLOT_RANGES } from "#lib/inventory/house-chests.ts";
import type { ReputationTier } from "#lib/utils/reputation.ts";
import {
  getItemSourceSummaries,
  getMinimumSourceLevel,
  groupItemSourceSummaries,
} from "#lib/server/item-source-summary.ts";
import { getReputationTiers } from "#lib/queries/factions.server.ts";
import type { Stored } from "#lib/types/stored.ts";
import type { PageServerLoad } from "./$types";

export const prerender = true;

export interface BackpackSource {
  type: ItemSourceType;
  id: string;
  name: string;
  source_level: number | null;
}

export interface BackpackListItem {
  id: string;
  name: string;
  quality: number;
  backpack_slots: number;
  backpack_is_unique: boolean;
  tooltip_html: string | null;
  min_source_level: number | null;
  sources: BackpackSource[];
}

export interface HouseStorageLocation {
  id: string;
  name: string;
  base_price: number;
  faction_id: string | null;
  faction_name: string | null;
  faction_required: number;
  zone_id: string | null;
  zone_name: string | null;
}

export interface HouseChestStructure {
  id: string;
  name: string;
  quality: number;
  structure_price: number;
  tooltip_html: string | null;
  slot_start: number;
  slot_end: number;
}

type BackpackRow = Omit<BackpackListItem, "min_source_level" | "sources">;

export interface InventoryMechanicsPageData {
  backpacks: BackpackListItem[];
  houses: HouseStorageLocation[];
  houseChests: HouseChestStructure[];
  itemIconPaths: Record<string, string | null>;
  reputationTiers: ReputationTier[];
  armorBreakingSkills: { id: string; name: string; break_armor_prob: number }[];
  /** The durability range of every pickaxe except the Rusty Pickaxe. */
  pickaxeDurability: { min: number; max: number };
  dungeonRefusedPotions: { id: string; name: string }[];
  repairRates: { id: string; name: string; rate: number }[];
}

function getBackpackRows(db: Database.Database): BackpackRow[] {
  // Source: mods/DataExporter/Exporters/ItemExporter.cs:DetermineItemType — BackpackItem assets export as item_type='backpack'
  // Source: mods/DataExporter/Exporters/ItemExporter.cs:PopulateBackpackFields — backpack_slots and backpack_is_unique export from BackpackItem fields
  // Source: server-scripts/BackpackItem.cs:isUnique,numSlots — BackpackItem.isUnique and numSlots define backpack uniqueness and storage grant
  return (
    db
      .prepare(
        `
      SELECT id, name, quality, backpack_slots, backpack_is_unique, tooltip_html
      FROM items
      WHERE item_type = 'backpack'
        AND backpack_slots > 0
      ORDER BY backpack_slots ASC, quality ASC, name ASC
    `,
      )
      .all() as Stored<BackpackRow>[]
  ).map((row) => ({
    ...row,
    backpack_is_unique: Boolean(row.backpack_is_unique),
  }));
}

function getHouseLocations(db: Database.Database): HouseStorageLocation[] {
  return db
    .prepare(
      `
      SELECT
        h.id,
        h.name,
        h.base_price,
        f.id AS faction_id,
        f.name AS faction_name,
        h.faction_required,
        h.zone_id,
        COALESCE(h.zone_name, z.name) as zone_name
      FROM houses h
      LEFT JOIN zones z ON z.id = h.zone_id
      LEFT JOIN factions f ON f.name = h.faction_id
      ORDER BY h.base_price ASC, h.name ASC
      `,
    )
    .all() as HouseStorageLocation[];
}

function getHouseChests(db: Database.Database): HouseChestStructure[] {
  const ids = Array.from(HOUSE_CHEST_SLOT_RANGES.keys());
  const placeholders = ids.map(() => "?").join(",");
  const rows = db
    .prepare(
      `
      SELECT id, name, quality, structure_price, tooltip_html
      FROM items
      WHERE item_type = 'structure'
        AND id IN (${placeholders})
      ORDER BY structure_price ASC, name ASC
      `,
    )
    .all(...ids) as Array<{
    id: string;
    name: string;
    quality: number;
    structure_price: number;
    tooltip_html: string | null;
  }>;

  return rows.map((row) => {
    const [slot_start, slot_end] = HOUSE_CHEST_SLOT_RANGES.get(row.id)!;
    return { ...row, slot_start, slot_end };
  });
}

function compareOptionalLevels(a: number | null, b: number | null): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a - b;
}

function compareBackpacks(a: BackpackListItem, b: BackpackListItem): number {
  return (
    a.backpack_slots - b.backpack_slots ||
    a.quality - b.quality ||
    compareOptionalLevels(a.min_source_level, b.min_source_level) ||
    a.name.localeCompare(b.name)
  );
}

export const load: PageServerLoad =
  async (): Promise<InventoryMechanicsPageData> => {
    const db = getDb();

    const rows = getBackpackRows(db);
    const sourcesByItemId = groupItemSourceSummaries(
      await getItemSourceSummaries(
        db,
        rows.map((row) => row.id),
      ),
    );

    const backpacks = rows
      .map((row) => {
        const sources = sourcesByItemId.get(row.id) ?? [];

        return {
          ...row,
          min_source_level: getMinimumSourceLevel(sources),
          sources,
        };
      })
      .sort(compareBackpacks);

    const houseChests = getHouseChests(db);
    const itemIconPaths = getItemIconPaths(
      db,
      [...backpacks, ...houseChests].map((item) => item.id),
    );
    return {
      backpacks,
      houses: getHouseLocations(db),
      houseChests,
      itemIconPaths,
      reputationTiers: getReputationTiers(),
      // Source: server-scripts/Combat.cs:DealDamageAt — DamageSkill.breakArmorProb gates the random equipment-slot durability loss.
      armorBreakingSkills: db
        .prepare(
          "SELECT id, name, break_armor_prob FROM skills WHERE break_armor_prob > 0 ORDER BY name",
        )
        .all() as InventoryMechanicsPageData["armorBreakingSkills"],
      pickaxeDurability: db
        .prepare(
          `SELECT MIN(json_extract(stats, '$.max_durability')) AS min,
             MAX(json_extract(stats, '$.max_durability')) AS max
           FROM items WHERE weapon_category = 'Pickaxe' AND id != 'rusty_pickaxe'`,
        )
        .get() as InventoryMechanicsPageData["pickaxeDurability"],
      // Source: server-scripts/PotionItem.cs:Use — a buff potion whose buff disallows dungeons is refused there.
      dungeonRefusedPotions: db
        .prepare(
          "SELECT id, name FROM items WHERE potion_buff_id IS NOT NULL AND potion_buff_allow_dungeon = 0 ORDER BY name",
        )
        .all() as InventoryMechanicsPageData["dungeonRefusedPotions"],
      // Source: server-scripts/PlayerNpcTrading.cs:CalculateRepairItemPrice — a set repairGoldPerDurability replaces the sell-price formula.
      repairRates: db
        .prepare(
          "SELECT id, name, repair_gold_per_durability AS rate FROM items WHERE repair_gold_per_durability > 0 ORDER BY name",
        )
        .all() as InventoryMechanicsPageData["repairRates"],
    };
  };

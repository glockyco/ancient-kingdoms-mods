import type Database from "better-sqlite3";
import type { AcquisitionModel } from "#lib/acquisition/types.ts";
import { itemSourcesFromModel } from "#lib/acquisition/item-sources.ts";
import type { CalculatedChestReward } from "#lib/calculation/chest-rewards.ts";
import type { ChestRewardRow } from "#lib/queries/chest-rewards.ts";
import type { ItemSources } from "#lib/types/item-sources.ts";
import { loadAcquisition } from "./acquisition.ts";

export async function loadItemSourceModel(
  db: Database.Database,
  itemIds: readonly string[],
): Promise<AcquisitionModel> {
  return loadAcquisition(db, { kind: "items", itemIds });
}

export function aggregateChestRewards(
  rows: CalculatedChestReward<ChestRewardRow>[],
): CalculatedChestReward<ChestRewardRow>[] {
  const outcomes = new Map<string, CalculatedChestReward<ChestRewardRow>>();
  for (const row of rows) {
    if (row.withheld) continue;
    const key = `${row.chest_item_id}:${row.item_id}`;
    const previous = outcomes.get(key);
    if (previous) previous.open_chance += row.open_chance;
    else outcomes.set(key, { ...row, item_name: row.display_name });
  }
  return [...outcomes.values()];
}

export async function getItemSources(
  db: Database.Database,
  itemId: string,
): Promise<ItemSources> {
  return getItemSourcesFromModel(
    db,
    await loadItemSourceModel(db, [itemId]),
    itemId,
  );
}

export function getItemSourcesFromModel(
  db: Database.Database,
  model: AcquisitionModel,
  itemId: string,
): ItemSources {
  return itemSourcesFromModel(model, itemId, bestRodQuality(db));
}

/** The quality of the best fishing rod, which the upper end of a catch chance assumes. */
export function bestRodQuality(db: Database.Database): number {
  const best = db
    .prepare(
      "SELECT MAX(quality) AS quality FROM items WHERE weapon_category = 'Fishing Rod'",
    )
    .get() as { quality: number | null };
  return best.quality ?? 0;
}

export async function getMonsterSources(db: Database.Database, itemId: string) {
  return (await getItemSources(db, itemId)).monsters;
}
export async function getQuestSources(db: Database.Database, itemId: string) {
  return (await getItemSources(db, itemId)).quests;
}

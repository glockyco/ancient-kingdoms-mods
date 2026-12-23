import { getEntityImagePaths } from "#lib/server/entity-image-paths.ts";
import {
  loadItemSourceModel,
  getItemSourcesFromModel,
  getMonsterSources,
  getQuestSources,
} from "#lib/server/item-sources.ts";
import { readProfession, type Profession } from "#lib/queries/professions.ts";
import { acquisitionQuery } from "#lib/server/acquisition.ts";
import { getDb } from "#lib/db.server.ts";
import type { PageServerLoad } from "./$types";
import { getItemIconPaths } from "#lib/server/item-icon-paths.ts";
import {
  CHEST_REWARDS_QUERY,
  assembleChests,
  type ChestRewardRow,
} from "#lib/queries/chest-rewards.ts";
import type { ChestDefinition } from "#lib/calculation/chest-rewards.ts";

export const prerender = true;

interface TreasureMapRow {
  chance: number | null;
  id: string;
  name: string;
  quality: number;
  tooltip_html: string | null;
  treasure_map_image_location: string | null;
  treasure_location_id: string;
  destination_zone_id: string;
  destination_zone_name: string;
  destination_sub_zone_name: string | null;
  position_x: number;
  position_y: number;
  reward_item_id: string;
  reward_item_name: string;
  reward_quality: number;
  reward_item_type: string | null;
  reward_item_tooltip: string | null;
}

interface KeyItem {
  id: string;
  name: string;
  quality: number;
  tooltip_html: string | null;
}

interface TreasureHunterPageData {
  monsterPortraits: Record<string, string | null>;
  profession: Profession;
  drops: Awaited<ReturnType<typeof getMonsterSources>>;
  special: Awaited<ReturnType<typeof getQuestSources>>;

  treasureMaps: TreasureMapRow[];
  buriedChestRewards: ChestRewardRow[];
  buriedChestRewardLimit: number;
  buriedChest: ChestDefinition<ChestRewardRow>;
  keyItems: Record<"random_map" | "buried_treasure_chest" | "shovel", KeyItem>;
  itemIconPaths: Record<string, string | null>;
}

interface RawTreasureMap {
  id: string;
  name: string;
  quality: number;
  tooltip_html: string | null;
  treasure_map_image_location: string | null;
  treasure_location_id: string;
  reward_id: string;
  reward_name: string | null;
  reward_quality: number;
  reward_item_type: string | null;
  reward_tooltip: string | null;
  zone_id: string;
  zone_name: string;
  sub_zone_name: string | null;
  position_x: number;
  position_y: number;
}

export const load: PageServerLoad =
  async (): Promise<TreasureHunterPageData> => {
    const db = getDb();

    const profession = await readProfession(
      acquisitionQuery(db),
      "treasure_hunter",
    );

    const rawMaps = db
      .prepare(
        `
    SELECT
      i.id,
      i.name,
      i.quality,
      i.tooltip_html,
      va.public_path AS treasure_map_image_location,
      tl.id as treasure_location_id,
      tl.reward_id,
      tl.zone_id,
      z.name as zone_name,
      zt.name as sub_zone_name,
      tl.position_x,
      tl.position_y,
      reward.name as reward_name,
      reward.quality AS reward_quality,
      reward.item_type as reward_item_type,
      reward.tooltip_html as reward_tooltip
    FROM items i
    LEFT JOIN visual_assets va ON va.entity_id=i.id AND va.domain='item' AND va.kind='treasure_map'
    JOIN treasure_locations tl ON tl.required_map_id = i.id
    JOIN zones z ON z.id = tl.zone_id
    LEFT JOIN zone_triggers zt ON zt.id = tl.sub_zone_id
    LEFT JOIN items reward ON reward.id = tl.reward_id

    ORDER BY i.quality DESC, i.name
  `,
      )
      .all() as RawTreasureMap[];

    const model = await loadItemSourceModel(
      db,
      rawMaps.map((m) => m.id),
    );
    const treasureMaps: TreasureMapRow[] = await Promise.all(
      rawMaps.map(async (map) => ({
        chance:
          (await getItemSourcesFromModel(db, model, map.id)).randoms.find(
            (s) => s.random_item_id === "random_map",
          )?.probability ?? null,
        id: map.id,
        name: map.name,
        quality: map.quality,
        tooltip_html: map.tooltip_html,
        treasure_map_image_location: map.treasure_map_image_location,
        treasure_location_id: map.treasure_location_id,
        destination_zone_id: map.zone_id,
        destination_zone_name: map.zone_name,
        destination_sub_zone_name: map.sub_zone_name,
        position_x: map.position_x,
        position_y: map.position_y,
        reward_item_id: map.reward_id,
        reward_item_name: map.reward_name ?? "Unknown",
        reward_quality: map.reward_quality,
        reward_item_type: map.reward_item_type,
        reward_item_tooltip: map.reward_tooltip,
      })),
    );

    const [buriedChest] = assembleChests(
      db
        .prepare(
          `${CHEST_REWARDS_QUERY} WHERE definition.item_id = 'buried_treasure_chest' ORDER BY entry.ordinal`,
        )
        .all() as ChestRewardRow[],
    );
    if (!buriedChest)
      throw new Error(
        "Missing portable chest definition for buried_treasure_chest",
      );
    const buriedChestRewards = buriedChest.rewards.filter(
      (reward) => !reward.withheld,
    );
    const buriedChestRewardLimit = buriedChest.num_items;

    const keyItemRows = db
      .prepare(
        `
    SELECT id, name, quality, tooltip_html
    FROM items
    WHERE id IN ('random_map', 'buried_treasure_chest', 'shovel')
  `,
      )
      .all() as KeyItem[];

    const keyItemsById = Object.fromEntries(
      keyItemRows.map((item) => [item.id, item]),
    ) as Record<string, KeyItem | undefined>;

    const requiredKeyItemIds = [
      "random_map",
      "buried_treasure_chest",
      "shovel",
    ] as const;
    for (const id of requiredKeyItemIds) {
      if (!keyItemsById[id]) {
        throw new Error(`Treasure Hunter key item is missing: ${id}`);
      }
    }

    const keyItems: TreasureHunterPageData["keyItems"] = {
      random_map: keyItemsById.random_map!,
      buried_treasure_chest: keyItemsById.buried_treasure_chest!,
      shovel: keyItemsById.shovel!,
    };

    const itemIconPaths = getItemIconPaths(db, [
      ...requiredKeyItemIds,
      ...treasureMaps.flatMap((map) => [map.id, map.reward_item_id]),
      ...buriedChestRewards.map((reward) => reward.item_id),
    ]);

    const drops = await getMonsterSources(db, "random_map");
    return {
      profession,
      drops,
      monsterPortraits: getEntityImagePaths(
        db,
        "monster",
        drops.map((m) => m.monster_id),
      ),
      special: await getQuestSources(db, "red_scabbard_map"),

      treasureMaps,
      buriedChestRewards,
      buriedChestRewardLimit,
      buriedChest,
      keyItems,
      itemIconPaths,
    };
  };

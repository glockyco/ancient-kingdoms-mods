import { primaryRewardFields } from "#lib/server/world-acquisition.ts";
import { detailTitle } from "#lib/seo/title.ts";
import { fishingTitle } from "#lib/server/placement-title.ts";
import { getDb } from "#lib/db.server.ts";
import { error } from "@sveltejs/kit";
import {
  getFishingSpotVariantDetails,
  getGatheringResourceByIdFromDb,
  getGatheringResourceDropsFromDb,
  getGatheringResourceSpawnsFromDb,
} from "#lib/queries/gather-items.server.ts";
import { loadAcquisition } from "#lib/server/acquisition.ts";
import { gatheringReference } from "#lib/acquisition/gathering.ts";
import { gatheringLabel } from "#lib/utils/gathering-odds.ts";
import { getItemLinkData } from "#lib/server/entity-image-paths.ts";
import { buildObtainabilityTree } from "#lib/server/obtainability.ts";
import type { ObtainabilityNode } from "#lib/types/recipes.ts";
import type { PageServerLoad, EntryGenerator } from "./$types";
import { gatheringResourceDescription } from "#lib/server/meta-description.ts";
import { gatheringResourcePageIds } from "../../../../scripts/gathering-resource-ids.mjs";
import {
  PROFESSION_MECHANICS,
  linearProcChance,
} from "#lib/data/professions/mechanics.ts";
import { commonItemProbability } from "#lib/utils/primary-rewards.ts";

export const prerender = true;

export const entries: EntryGenerator = () => {
  const db = getDb();
  const resources = db
    .prepare("SELECT id, is_fishing_spot FROM gathering_resources")
    .all() as { id: string; is_fishing_spot: number }[];

  return gatheringResourcePageIds(resources).map((id) => ({ id }));
};

export const load: PageServerLoad = async ({ params }) => {
  const db = getDb();
  const resource = await getGatheringResourceByIdFromDb(db, params.id);

  if (!resource) {
    throw error(404, "Gathering resource not found");
  }

  const fishingSpotVariants = resource.is_fishing_spot
    ? await getFishingSpotVariantDetails(db, resource)
    : [];
  const rods = resource.is_fishing_spot
    ? (db
        .prepare(
          `
          SELECT id AS item_id, name AS item_name, quality, tooltip_html
          FROM items
          WHERE weapon_category = 'Fishing Rod'
          ORDER BY quality, name
        `,
        )
        .all() as {
        item_id: string;
        item_name: string;
        quality: number;
        tooltip_html: string | null;
      }[])
    : [];
  const pickaxes = resource.is_mineral
    ? (db
        .prepare(
          `
          SELECT quality, MAX(weapon_mining_success_bonus) AS success_bonus
          FROM items
          WHERE weapon_category = 'Pickaxe'
          GROUP BY quality
          ORDER BY quality
        `,
        )
        .all() as { quality: number; success_bonus: number }[])
    : [];
  const fishermanSetPieces = resource.is_fishing_spot
    ? (db
        .prepare(
          `SELECT id AS itemId, name AS itemName
           FROM items
           WHERE id IN ('fishermans_hat', 'fishermans_garb', 'fishermans_trousers')
           ORDER BY CASE id WHEN 'fishermans_hat' THEN 0
                            WHEN 'fishermans_garb' THEN 1 ELSE 2 END`,
        )
        .all() as { itemId: string; itemName: string }[])
    : [];
  const fishPoolRows = resource.is_fishing_spot
    ? (db
        .prepare(
          `
          SELECT DISTINCT entry.item_id, i.name AS item_name, i.quality, i.tooltip_html
          FROM loot_pool_entries entry
          JOIN loot_pools pool ON pool.id = entry.pool_id AND pool.kind = 'fishing_fallback'
          JOIN items i ON i.id = entry.item_id
          WHERE entry.withheld = 0
          ORDER BY i.quality, i.name
        `,
        )
        .all() as {
        item_id: string;
        item_name: string;
        quality: number;
        tooltip_html: string | null;
      }[])
    : [];
  const fishPoolsByQuality: Record<
    number,
    {
      item_id: string;
      item_name: string;
      quality: number;
      tooltip_html: string | null;
    }[]
  > = {};
  for (const fish of fishPoolRows) {
    (fishPoolsByQuality[fish.quality] ??= []).push(fish);
  }
  const selectedFishingSpotVariantIndex = Math.max(
    0,
    fishingSpotVariants.findIndex(
      (variant) => variant.resource.id === resource.id,
    ),
  );
  const selectedVariant =
    fishingSpotVariants[selectedFishingSpotVariantIndex] ?? null;
  const selectedResource = selectedVariant?.resource ?? resource;
  const drops =
    selectedVariant?.drops ?? getGatheringResourceDropsFromDb(db, resource.id);
  const spawns =
    selectedVariant?.spawns ??
    getGatheringResourceSpawnsFromDb(db, resource.id);

  const resourceIds = fishingSpotVariants.length
    ? fishingSpotVariants.map((variant) => variant.resource.id)
    : [resource.id];
  const providerRows = db
    .prepare(
      `SELECT id FROM gathering_resource_spawns WHERE resource_id IN (${resourceIds.map(() => "?").join(",")})`,
    )
    .all(...resourceIds) as { id: string }[];
  const acquisition = await loadAcquisition(db, {
    kind: "providers",
    providers: providerRows.map(({ id }) => ({ kind: "resource_spawns", id })),
  });
  const acquisitionMethods = [...acquisition.methodViews.values()];
  for (const drop of drops) {
    drop.actual_drop_chance = commonItemProbability(
      acquisitionMethods.filter(
        (method) =>
          method.kind === "gather" &&
          method.detail.resource_id === selectedResource.id,
      ),
      drop.item_id,
      selectedResource.is_fishing_spot ? "cast" : "attempt",
    );
  }
  let toolObtainabilityTree: ObtainabilityNode | null = null;
  if (selectedResource.tool_required_id)
    toolObtainabilityTree = await buildObtainabilityTree(
      db,
      selectedResource.tool_required_id,
      1,
      0,
      new Set<string>(),
      true,
    );

  // How many spawns can give each amount, if the amount differs between spawns.
  const spawnsByAmount = new Map<number, number>();
  for (const method of acquisitionMethods) {
    if (
      method.kind !== "gather" ||
      method.detail.resource_id !== selectedResource.id
    )
      continue;
    const { item_reward_id, item_reward_amount } = primaryRewardFields(
      [method],
      {},
    );
    if (item_reward_id)
      spawnsByAmount.set(
        item_reward_amount,
        (spawnsByAmount.get(item_reward_amount) ?? 0) + method.providers.length,
      );
  }
  const harvestAmounts =
    spawnsByAmount.size > 1
      ? [...spawnsByAmount]
          .map(([max, spawn_count]) => ({ max, spawn_count }))
          .sort((a, b) => a.max - b.max)
      : [];

  const rewardId = selectedResource.item_reward_id;
  const questMethod =
    rewardId && selectedResource.item_reward_quest_only
      ? acquisitionMethods.find((method) => method.kind === "gather")
      : undefined;
  const questRewardOdds =
    rewardId && questMethod
      ? gatheringLabel(gatheringReference(acquisition, questMethod)(rewardId))
      : null;

  const zoneNames = [
    ...new Set(
      (fishingSpotVariants.length > 0
        ? fishingSpotVariants.flatMap((variant) => variant.spawns)
        : spawns
      ).map((spawn) => spawn.zone_name),
    ),
  ];
  const description = gatheringResourceDescription(
    {
      name: selectedResource.name,
      is_plant: selectedResource.is_plant,
      is_mineral: selectedResource.is_mineral,
      is_fishing_spot: selectedResource.is_fishing_spot,
      is_radiant_spark: selectedResource.is_radiant_spark,
      level: selectedResource.level,
      tool_required_name: selectedResource.tool_required_name,
      gathering_exp: selectedResource.gathering_exp,
      item_reward_name: selectedResource.item_reward_name,
      item_reward_amount: selectedResource.item_reward_amount,
      item_reward_quest_only: selectedResource.item_reward_quest_only,
      item_reward_amount_min: 1,
      catches: [
        ...new Set(
          drops
            .filter((drop) => !drop.is_fishing_trash)
            .slice(0, 3)
            .map((drop) => drop.item_name),
        ),
      ],
      radiant_chance_min: linearProcChance(
        PROFESSION_MECHANICS.radiant_seeker.procChance,
        0,
      ),
      radiant_chance_max: linearProcChance(
        PROFESSION_MECHANICS.radiant_seeker.procChance,
        100,
      ),
    },
    zoneNames,
  );

  const itemIds = new Set([
    ...drops.map((drop) => drop.item_id),
    ...fishPoolRows.map((fish) => fish.item_id),
    ...fishermanSetPieces.map((piece) => piece.itemId),
  ]);
  for (const current of [
    selectedResource,
    ...fishingSpotVariants.map((variant) => variant.resource),
  ]) {
    if (current.tool_required_id) itemIds.add(current.tool_required_id);
    if (current.item_reward_id) itemIds.add(current.item_reward_id);
  }
  for (const variant of fishingSpotVariants) {
    for (const drop of variant.drops) itemIds.add(drop.item_id);
  }

  return {
    title: selectedResource.is_fishing_spot
      ? fishingTitle(db, selectedResource)
      : detailTitle(selectedResource.name, {
          family: selectedResource.is_mineral
            ? "Mineral"
            : selectedResource.is_plant
              ? "Plant"
              : selectedResource.is_radiant_spark
                ? "Radiant Spark"
                : "Gathering Resource",
        }),
    resource: selectedResource,
    drops,
    spawns,
    rods,
    pickaxes,
    fishPoolsByQuality,
    fishermanSetPieces,
    itemLinks: getItemLinkData(db, itemIds),
    toolObtainabilityTree,
    description,
    fishingSpotVariants,
    selectedFishingSpotVariantIndex,
    harvestAmounts,
    questRewardOdds,
    acquisitionMethods,
    acquisitionRows: acquisition.rows,
  };
};

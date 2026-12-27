import { craftedProfessions } from "#lib/data/professions/craft-links.ts";
import { sourceNote, type SourceNote } from "#lib/acquisition/coverage.ts";
import { acquisitionQuery } from "#lib/server/acquisition.ts";
import { getDb } from "#lib/db.server.ts";
import { error } from "@sveltejs/kit";
import { formatNumber } from "#lib/utils/format.ts";
import type { PageServerLoad, EntryGenerator } from "./$types";
import type { ItemDetailPageData } from "#lib/types/items.ts";
import type { EntityVisualAsset } from "#lib/types/visual-assets.ts";
import { ITEM_DETAIL_SELECT, type Item } from "#lib/queries/items.ts";
import {
  loadItemSourceModel,
  aggregateChestRewards,
  getItemSourcesFromModel,
  sourceEntity,
} from "#lib/server/item-sources.ts";
import {
  projectDefinitionInspection,
  projectItemSources,
  projectItemSeasons,
} from "#lib/acquisition/projections.ts";
import { loadAcquisitionItems } from "#lib/acquisition/items.ts";
import { itemDescription, itemTitle } from "#lib/server/meta-description.ts";
import { itemUsagesFromModel } from "#lib/server/item-usages.ts";
import { getRecipeDefinitions } from "#lib/server/obtainability.ts";
import { getItemIconPaths } from "#lib/server/item-icon-paths.ts";
import {
  getEntityImagePaths,
  getItemLinkData,
} from "#lib/server/entity-image-paths.ts";
import {
  loadAugmentChains,
  type AugmentChains,
} from "#lib/server/augment-chains.ts";
import {
  itemMapLocations,
  MAP_PROVIDER_CATEGORY,
} from "#lib/map/acquisition.ts";
import { skillEffectInputs } from "#lib/skills/skillEffects.server.ts";
import { formatSkillEffect } from "#lib/utils/formatSkillEffect.ts";
import {
  getItemRegionalCooking,
  type ItemRegionalCooking,
} from "#lib/queries/regional-events.server.ts";

import { calculateChestRewards } from "#lib/calculation/chest-rewards.ts";
import {
  CHEST_REWARDS_QUERY,
  assembleChests,
  type ChestRewardRow,
} from "#lib/queries/chest-rewards.ts";

const FISHERMAN_COSTUME_IDS = new Set([
  "fishermans_hat",
  "fishermans_garb",
  "fishermans_trousers",
]);

type FishingRole = "fish" | "trash_fish" | "rod" | "costume" | null;
export const prerender = true;

// Generate entries for all items at build time
export const entries: EntryGenerator = () => {
  const db = getDb();
  const items = db.prepare("SELECT id FROM items").all() as Array<{
    id: string;
  }>;

  return items.map((item) => ({ id: item.id }));
};

type QuestDetails = Record<
  string,
  { type: string; givers: { id: string; name: string }[] }
>;

type MapLinks = Record<
  | "monster"
  | "npc"
  | "altar"
  | "chest"
  | "portal"
  | "resource"
  | "quest"
  | "market_stall",
  string[]
>;

// Load item data at build time (for SSR/prerendering)
export const load: PageServerLoad = async ({
  params,
}): Promise<
  ItemDetailPageData & {
    hasMapLocation: boolean;
    /** Related entities with a visible map location for this item, by map category. */
    mapLinks: MapLinks;
    questDetails: QuestDetails;
    coverage: SourceNote | null;
    craftingLinks: ReturnType<typeof craftedProfessions>;
    acquisitionNotes: string[];
    /** What the piece does once placed, for an item the house panel sells; undefined otherwise. */
    furnitureRole?: string | null;
    foodBuffUsesTavernSpirit: boolean;
    /** A Double XP potion, which the game refuses while a seasonal Double XP event runs. */
    blockedDuringSeasons: boolean;
    /** Effect summary of the potion or food buff at the rank the item applies. */
    consumableBuffEffect: string | null;
    /** Cooking requests the item counts for as a dish, or feeds as meat. */
    regionalCooking: ItemRegionalCooking[];
    /** Recipes hidden by configuration that make or use this item. */
    redactedRecipes: { result: number; material: number };
    /** Redacted quests that need this item. */
    redactedQuests: number;
    /** The augment families this item moves along or belongs to, with the item marked. */
    augmentChains: (AugmentChains & { currentId: string | null }) | null;
    fatecharmZone: string | null;
    fatecharmBosses: { id: string; name: string }[];
    itemLinks: ReturnType<typeof getItemLinkData>;
    monsterImagePaths: ReturnType<typeof getEntityImagePaths>;
    resourceImagePaths: ReturnType<typeof getEntityImagePaths>;
    npcImagePaths: ReturnType<typeof getEntityImagePaths>;
  }
> => {
  const db = getDb();

  const item = db
    .prepare(`${ITEM_DETAIL_SELECT} WHERE i.id = ?`)
    .get(params.id) as Item | undefined;

  if (!item) {
    throw error(404, `Item not found: ${params.id}`);
  }
  const fatecharmId =
    item.luck_token_role === "fatecharm"
      ? item.id
      : item.luck_token_role === "fragment"
        ? item.fragment_result_item_id
        : null;
  const fatecharmTargets = fatecharmId
    ? (db
        .prepare(
          `SELECT DISTINCT m.id, m.name, d.loot_zone_id
           FROM acquisition_kill_details d JOIN monsters m ON m.id = d.monster_id
           WHERE d.fatecharm_item_id = ?
           ORDER BY m.name, m.id`,
        )
        .all(fatecharmId) as {
        id: string;
        name: string;
        loot_zone_id: string | null;
      }[])
    : [];
  const fatecharmZone =
    item.luck_token_zone_id &&
    fatecharmTargets.some(
      (target) => target.loot_zone_id === item.luck_token_zone_id,
    )
      ? item.luck_token_zone_name
      : null;
  const fatecharmBosses = [
    ...new Map(
      fatecharmTargets
        .filter(
          (target) =>
            !fatecharmZone || target.loot_zone_id !== item.luck_token_zone_id,
        )
        .map(({ id, name }) => [id, { id, name }]),
    ).values(),
  ];

  const execute = acquisitionQuery(db);
  const model = await loadItemSourceModel(db, [params.id]);

  const serviceNpcs = (kind: "essence" | "blessing") =>
    [
      ...new Map(
        [...model.methodViews.values()]
          .filter((method) => method.rooted && method.kind === kind)
          .flatMap((method) => method.providers)
          .filter((provider) => provider.ref.kind === "npcs")
          .map((provider) => [
            provider.ref.id,
            { id: provider.ref.id, name: provider.name },
          ]),
      ).values(),
    ].sort((a, b) => a.name.localeCompare(b.name));
  const essenceTraders =
    params.id === "primal_essence" ? serviceNpcs("essence") : [];
  // A placed workstation offers the recipes of its type, like the world stations of that type.
  const workstationKinds = db
    .prepare(
      `SELECT d.display_kind AS kind, count(DISTINCT coalesce(d.crafting_recipe_id, d.alchemy_recipe_id, d.scribing_recipe_id)) AS n
       FROM acquisition_home_providers h
       JOIN acquisition_recipe_details d ON d.id = h.method_id
       WHERE h.structure_item_id = ?
       GROUP BY d.display_kind`,
    )
    .all(params.id) as Array<{ kind: string; n: number }>;
  const workstationKind = workstationKinds[0];
  const worldStationQuery: Record<string, [string, string]> = {
    crafting: [
      "SELECT id, zone_id, zone_name, sub_zone_name FROM crafting_stations WHERE is_cooking_oven = 0",
      "crafting_station",
    ],
    cooking: [
      "SELECT id, zone_id, zone_name, sub_zone_name FROM crafting_stations WHERE is_cooking_oven = 1",
      "crafting_station",
    ],
    alchemy: [
      "SELECT id, zone_id, zone_name, sub_zone_name FROM alchemy_tables",
      "alchemy_table",
    ],
    scribing: [
      "SELECT id, zone_id, zone_name, sub_zone_name FROM scribing_tables",
      "scribing_table",
    ],
  };
  const workstation =
    workstationKinds.length === 1 && workstationKind.kind in worldStationQuery
      ? (() => {
          const [sql, entityType] = worldStationQuery[workstationKind.kind];
          return {
            type: (workstationKind.kind.charAt(0).toUpperCase() +
              workstationKind.kind.slice(1)) as
              "Crafting" | "Cooking" | "Alchemy" | "Scribing",
            recipeCount: workstationKind.n,
            worldStations: (
              db.prepare(`${sql} ORDER BY zone_name`).all() as Array<{
                id: string;
                zone_id: string;
                zone_name: string;
                sub_zone_name: string | null;
              }>
            ).map((station) => ({
              ...station,
              entityType: entityType as
                "crafting_station" | "alchemy_table" | "scribing_table",
            })),
          };
        })()
      : null;

  // For token of redemption, get all veteran master NPCs
  let veteranMasters: Array<{ id: string; name: string }> = [];
  if (params.id === "token_of_redemption") {
    veteranMasters = db
      .prepare(
        `SELECT id, name FROM npcs WHERE json_extract(roles, '$.is_veteran_master') = 1`,
      )
      .all() as Array<{ id: string; name: string }>;
  }

  // For non-set augments (gems that add stats to equipment), get augmenter NPCs
  let augmenters: Array<{ id: string; name: string }> = [];
  if (item.item_type === "augment" && !item.augment_armor_set_name) {
    augmenters = db
      .prepare(
        `SELECT id, name FROM npcs WHERE json_extract(roles, '$.is_augmenter') = 1`,
      )
      .all() as Array<{ id: string; name: string }>;
  }

  const priestesses =
    params.id === "cursed_rune" || params.id === "blessed_rune"
      ? serviceNpcs("blessing")
      : [];

  const fishingRole: FishingRole = (() => {
    if (FISHERMAN_COSTUME_IDS.has(item.id)) return "costume";
    if (item.weapon_category === "Fishing Rod") return "rod";
    const fishRow = db
      .prepare("SELECT is_trash FROM fish WHERE item_id = ?")
      .get(item.id) as { is_trash: number } | undefined;
    if (fishRow) return fishRow.is_trash ? "trash_fish" : "fish";
    return null;
  })();

  const fishingEffect = FISHERMAN_COSTUME_IDS.has(item.id)
    ? {
        title: "Fishing Bonus",
        description_paragraphs: [
          "Each Fisherman set piece adds 2% to the catch chance of every fish available at the Fishing Spot.",
          "This bonus applies only after you get a bite. Bite chance is determined by your Fishing skill, the Fishing Spot tier, and your rod.",
        ],
        fishing_page_href: "/professions/fishing#calculator",
      }
    : null;

  const progression = db
    .prepare("SELECT max_level FROM progression_rules WHERE id = 1")
    .get() as { max_level: number } | undefined;
  if (!progression) throw new Error("Missing progression_rules.max_level");
  const chestRows = db
    .prepare(
      `${CHEST_REWARDS_QUERY} WHERE definition.item_id = ? ORDER BY entry.ordinal`,
    )
    .all(params.id) as ChestRewardRow[];
  const [chest] = assembleChests(chestRows);
  const chestRewards = chest
    ? aggregateChestRewards(calculateChestRewards(chest, 0))
    : [];

  // Preserve the item tables using the canonical acquisition model.
  const sources = await getItemSourcesFromModel(db, model, params.id);
  const usages = itemUsagesFromModel(model, params.id);
  const acquisitionNotes: string[] = [];
  const starters = new Set(
    projectItemSources(model, params.id)
      .methods.filter((method) => method.kind === "creation")
      .map((method) => String(method.detail.class_id)),
  );
  const classCount = db
    .prepare("SELECT COUNT(*) AS count FROM classes")
    .get() as { count: number };
  if (starters.size === classCount.count && starters.size > 0) {
    acquisitionNotes.push("Every new character starts with this item.");
  } else if (starters.size > 0) {
    const names = [...starters]
      .map((id) => String(model.entities.get("classes")?.get(id)?.name ?? id))
      .sort();
    acquisitionNotes.push(
      `New ${names.join(", ")} characters start with this item.`,
    );
  }
  const furniture = db
    .prepare("SELECT role FROM house_furniture WHERE item_id = ?")
    .get(params.id) as { role: string | null } | undefined;
  if (furniture) {
    acquisitionNotes.push(
      `Buy and place this furniture through the house panel for ${formatNumber(item.structure_price)} gold while at a house owned by your account.`,
    );
  }
  const redactedRecipes = { result: 0, material: 0 };
  for (const row of db
    .prepare(
      "SELECT role, recipes FROM redacted_recipe_items WHERE item_id = ?",
    )
    .all(params.id) as Array<{ role: "result" | "material"; recipes: number }>)
    redactedRecipes[row.role] = row.recipes;
  const redactedQuests =
    (
      db
        .prepare("SELECT quests FROM redacted_quest_items WHERE item_id = ?")
        .get(params.id) as { quests: number } | undefined
    )?.quests ?? 0;
  const coverage = sourceNote(model, item, redactedRecipes.result > 0);
  const mapLocations = itemMapLocations(model, params.id);
  const hasMapLocation = mapLocations.length > 0;

  // A row links to the map only where the map can show it for this item: the same
  // visible locations the item's own map link highlights.
  const mapLinks: MapLinks = {
    monster: [],
    npc: [],
    altar: [],
    chest: [],
    portal: [],
    resource: [],
    quest: [],
    market_stall: [],
  };
  for (const location of mapLocations) {
    const category = MAP_PROVIDER_CATEGORY[location.provider.kind];
    // A spawn location links its template, which the map selects as a group.
    const id =
      location.provider.kind === "monster_spawns"
        ? sourceEntity(model, "monster_spawns", location.provider.id)
            ?.monster_id
        : location.provider.kind === "resource_spawns"
          ? sourceEntity(
              model,
              "gathering_resource_spawns",
              location.provider.id,
            )?.resource_id
          : location.provider.id;
    if (category && category in mapLinks && typeof id === "string")
      mapLinks[category as keyof MapLinks].push(id);
  }
  // A quest's map selection highlights its NPCs, its kill targets and its discovery areas.
  const questIds = [
    ...new Set([...sources.quests, ...usages.quests].map((q) => q.quest_id)),
  ];
  const questDetails: QuestDetails = {};
  if (questIds.length > 0) {
    const offers = db
      .prepare(
        `SELECT DISTINCT q.id, q.display_type, n.id AS npc_id, n.name
      FROM quests q
      LEFT JOIN npc_quest_memberships m ON m.quest_id = q.id AND m.role = 'offer'
      LEFT JOIN npcs n ON n.id = m.npc_id
      WHERE q.id IN (SELECT value FROM json_each(?))
      ORDER BY n.name, n.id`,
      )
      .all(JSON.stringify(questIds)) as {
      id: string;
      display_type: string;
      npc_id: string | null;
      name: string | null;
    }[];
    for (const offer of offers) {
      const details = (questDetails[offer.id] ??= {
        type: offer.display_type,
        givers: [],
      });
      if (offer.npc_id && offer.name)
        details.givers.push({ id: offer.npc_id, name: offer.name });
    }
  }
  if (questIds.length > 0)
    mapLinks.quest = (
      db
        .prepare(
          `SELECT q.id FROM quests q
           WHERE q.id IN (${questIds.map(() => "?").join(",")})
             AND (EXISTS (SELECT 1 FROM npc_quest_memberships m JOIN npc_spawns s ON s.id = m.npc_spawn_id
                          WHERE m.quest_id = q.id AND s.position_x IS NOT NULL)
               OR EXISTS (SELECT 1 FROM quest_objectives o JOIN quest_objective_monsters t ON t.id = o.id
                          JOIN monster_spawns s ON s.monster_id = t.monster_id
                          WHERE o.quest_id = q.id AND o.withheld = 0 AND s.position_x IS NOT NULL)
               OR EXISTS (SELECT 1 FROM quest_objectives o JOIN quest_objective_locations l ON l.id = o.id
                          WHERE o.quest_id = q.id AND o.withheld = 0 AND l.area_shape IS NOT NULL))`,
        )
        .all(...questIds) as { id: string }[]
    ).map((row) => row.id);
  for (const key of Object.keys(mapLinks) as (keyof MapLinks)[])
    mapLinks[key] = [...new Set(mapLinks[key])];

  const recipeMaterials: ItemDetailPageData["recipeMaterials"] = {};
  for (const recipe of sources.recipes) {
    recipeMaterials[recipe.variant_id ?? recipe.recipe_id] =
      recipe.materials ?? [];
  }
  let taughtRecipes: ItemDetailPageData["taughtRecipes"] = [];
  if (item.recipe_potion_learned_id) {
    const taughtRecipe = db
      .prepare("SELECT id FROM alchemy_recipes WHERE result_item_id = ?")
      .get(item.recipe_potion_learned_id) as { id: string } | undefined;
    if (!taughtRecipe) {
      throw new Error(
        `Missing alchemy recipe for ${item.recipe_potion_learned_id}`,
      );
    }
    taughtRecipes = (await getRecipeDefinitions(db, [taughtRecipe.id])).map(
      (recipe) => ({
        variant_id: recipe.method_id,
        tier: recipe.tier,
        materials: recipe.materials,
      }),
    );
    recipeMaterials[item.recipe_potion_learned_id] =
      taughtRecipes[0]?.materials ?? [];
  }

  const inspection = projectDefinitionInspection(model, params.id);
  const acquisitionItems = await loadAcquisitionItems(execute, model);
  const hasWithheldRandomOutcomes = (
    model.rows.facts.item_pool_definitions ?? []
  ).some(
    (binding) =>
      binding.item_id === params.id &&
      binding.role === "random" &&
      model.entriesByPool
        .get(String(binding.pool_id))
        ?.some((entry) => entry.withheld),
  );
  const randomOutcomes = inspection.randomOutcomes.flatMap((outcome) =>
    outcome.itemId && outcome.probability !== null
      ? [
          {
            item_id: outcome.itemId,
            item_name: acquisitionItems[outcome.itemId]?.name ?? outcome.itemId,
            quality: acquisitionItems[outcome.itemId]?.quality ?? 0,
            probability: outcome.probability,
          },
        ]
      : [],
  );

  // Load treasure location for treasure map items
  type TreasureLocation = {
    location_id: string;
    zone_id: string;
    zone_name: string;
    reward_id: string | null;
    reward_name: string | null;
    position_x: number;
    position_y: number;
  };
  let treasureLocation: TreasureLocation | null = null;

  if (item.item_type === "treasure_map") {
    treasureLocation =
      (db
        .prepare(
          `
        SELECT
          tl.id as location_id,
          tl.zone_id,
          z.name as zone_name,
          tl.reward_id,
          reward.name as reward_name,
          tl.position_x,
          tl.position_y
        FROM treasure_locations tl
        JOIN zones z ON z.id = tl.zone_id
        LEFT JOIN items reward ON reward.id = tl.reward_id
        WHERE tl.required_map_id = ?
      `,
        )
        .get(params.id) as TreasureLocation | undefined) ?? null;
  }

  const packContents = inspection.fixedContents.flatMap((outcome) =>
    outcome.itemId && outcome.amount.kind === "exact"
      ? [
          {
            item_id: outcome.itemId,
            item_name: acquisitionItems[outcome.itemId]?.name ?? outcome.itemId,
            quality: acquisitionItems[outcome.itemId]?.quality ?? 0,
            amount: outcome.amount.value,
          },
        ]
      : [],
  );

  // Chest-key open count: how many chests this key opens, across how many zones.
  let chestKeyOpens: { chestCount: number; zoneCount: number } | undefined;
  if (item.is_chest_key) {
    const chests = new Map(
      model.rows.details.world_chest
        .filter((detail) => detail.key_item_id === params.id)
        .map((detail) => [
          detail.chest_id,
          model.entities.get("chests")?.get(detail.chest_id),
        ]),
    );
    chestKeyOpens = {
      chestCount: chests.size,
      zoneCount: new Set(
        [...chests.values()].flatMap((chest) =>
          chest?.zone_id ? [chest.zone_id] : [],
        ),
      ).size,
    };
  }

  const mergeResultName = usages.merges[0]?.result_item_name ?? null;
  // Source: server-scripts/BuffSkill.cs:7-12 — buffTime is a LinearFloat with baseValue = duration_base.
  // Source: server-scripts/PotionItem.cs:GetBuffLevelWithElixirEndurance — potion buff level is resolved at use time from the player's veteran rank.
  // Source: server-scripts/Pet.cs:TryUseUtilityPotion — mercenary utility potions pass Networkowner to resolve that level. Runtime veteran rank is unknown here.
  const buffId =
    item.potion_buff_id || item.food_buff_id || item.relic_buff_id || null;
  let buffDurationSeconds: number | null = null;
  let relicIsCleanse = false;
  let foodBuffUsesTavernSpirit = false;
  let blockedDuringSeasons = false;
  if (buffId) {
    const row = db
      .prepare(
        "SELECT duration_base, is_cleanse, buff_category, is_double_exp_spell FROM skills WHERE id = ?",
      )
      .get(buffId) as
      | {
          duration_base: number;
          is_cleanse: number;
          buff_category: string | null;
          is_double_exp_spell: number;
        }
      | undefined;
    buffDurationSeconds = row?.duration_base ?? null;
    relicIsCleanse = Boolean(item.relic_buff_id && row?.is_cleanse);
    foodBuffUsesTavernSpirit = Boolean(
      item.food_buff_id &&
      (row?.buff_category === "Food" || row?.buff_category === "Drink"),
    );
    // Source: server-scripts/PotionItem.cs:CanUse — a Double XP potion cannot be used while Halloween or the Winter Festival grants its own Double XP buff.
    blockedDuringSeasons = Boolean(
      item.potion_buff_id && row?.is_double_exp_spell,
    );
  }
  const scrollSkillMaxRank = item.scroll_skill_id
    ? (
        db
          .prepare("SELECT max_level FROM skills WHERE id = ?")
          .get(item.scroll_skill_id) as { max_level: number }
      ).max_level
    : null;
  const consumableBuffId = item.potion_buff_id || item.food_buff_id;
  const consumableBuffEffect = consumableBuffId
    ? formatSkillEffect(
        skillEffectInputs([
          {
            id: consumableBuffId,
            runtimeLevel: item.potion_buff_id
              ? item.potion_buff_level
              : item.food_buff_level,
          },
        ])[0],
      )
    : null;

  const visualAsset =
    (db
      .prepare(
        `SELECT public_path, width, height, source_field, source_type
         FROM visual_assets
         WHERE domain = 'item' AND entity_id = ? AND kind = 'icon'`,
      )
      .get(params.id) as EntityVisualAsset | undefined) ?? null;

  // Pet whistles carry the creature they summon; the icon alone does not show
  // what the pet looks like, which is the first thing anyone wants to see.
  const petVisualAsset =
    (db
      .prepare(
        `SELECT public_path, width, height, source_field, source_type
         FROM visual_assets
         WHERE domain = 'item' AND entity_id = ? AND kind = 'pet'`,
      )
      .get(params.id) as EntityVisualAsset | undefined) ?? null;

  const setMembers = JSON.parse(
    item.augment_armor_set_members ?? "[]",
  ) as Array<{ item_id: string }>;
  if (setMembers.length) {
    const qualities = new Map(
      (
        db
          .prepare(
            "SELECT id, quality FROM items WHERE id IN (SELECT value FROM json_each(?))",
          )
          .all(
            JSON.stringify(setMembers.map((member) => member.item_id)),
          ) as Array<{ id: string; quality: number }>
      ).map((member) => [member.id, member.quality]),
    );
    item.augment_armor_set_members = JSON.stringify(
      setMembers.map((member) => ({
        ...member,
        quality: qualities.get(member.item_id),
      })),
    );
  }
  const itemIconPaths = getItemIconPaths(
    db,
    item.augment_armor_set_members
      ? (
          JSON.parse(item.augment_armor_set_members) as Array<{
            item_id: string;
          }>
        ).map((member) => member.item_id)
      : [],
  );

  const description = coverage
    ? `${item.name}. ${coverage.explanation}`
    : itemDescription(item, {
        usages,
        redactedUses: {
          recipes: redactedRecipes.material,
          quests: redactedQuests,
        },
        packContents,
        randomOutcomes: hasWithheldRandomOutcomes ? undefined : randomOutcomes,
        chestKeyOpens,
        mergeResultName,
        buffDurationSeconds,
        relicIsCleanse,
        scrollSkillMaxRank,
        sources,
        seasons: projectItemSeasons(model, params.id),
        treasureLocation,
        buffEffect: consumableBuffEffect,
        recipeIngredients: sources.recipes[0]
          ? recipeMaterials[
              sources.recipes[0].variant_id ?? sources.recipes[0].recipe_id
            ]
          : undefined,
      });
  const title = itemTitle(item);

  let augmentChains: (AugmentChains & { currentId: string | null }) | null =
    null;
  if (
    item.item_type === "augment_upgrade" ||
    sources.augmentUpgrades.length > 0 ||
    usages.augmentUpgrades.length > 0
  ) {
    const chains = loadAugmentChains(db);
    if (item.item_type === "augment_upgrade") {
      augmentChains = { ...chains, currentId: null };
    } else {
      const family = chains.families.find((candidate) =>
        candidate.tiers.some((tier) => tier.id === item.id),
      );
      if (!family)
        throw error(
          500,
          `Augment upgrade rows name ${item.id}, which no augment family holds`,
        );
      augmentChains = { ...chains, families: [family], currentId: item.id };
    }
  }

  return {
    itemLinks: getItemLinkData(
      db,
      [
        item.luck_token_fragment_name ? item.luck_token_fragment_id : null,
        item.fragment_result_item_name ? item.fragment_result_item_id : null,
        item.recipe_potion_learned_name ? item.recipe_potion_learned_id : null,
        item.taught_by_recipe_id,
        treasureLocation ? "shovel" : null,
        treasureLocation?.reward_name ? treasureLocation.reward_id : null,
        priestesses.length && item.id === "cursed_rune" ? "blessed_rune" : null,
        priestesses.length && item.id === "blessed_rune" ? "cursed_rune" : null,
        ...Object.values(recipeMaterials).flatMap((materials) =>
          materials.map((material) => material.item_id),
        ),
        ...sources.vendors.map((vendor) => vendor.currency_item_id),
        ...sources.merges.flatMap((source) => source.component_item_ids),
        ...sources.treasureMaps.map((source) => source.map_item_id),
        ...sources.chests.map((source) => source.key_required_id),
        ...sources.packs.map((source) => source.pack_item_id),
        ...sources.randoms.map((source) => source.random_item_id),
        ...sources.chestItems.map((source) => source.chest_item_id),
        ...usages.recipes.map((usage) => usage.result_item_id),
        ...usages.currency.map((usage) => usage.purchasable_item_id),
        ...usages.chests.map((usage) => usage.item_reward_id),
        ...usages.merges
          .slice(0, 1)
          .flatMap((usage) =>
            usage.all_components.every((component) => component.item_id)
              ? [
                  usage.result_item_id,
                  ...usage.all_components.map((component) => component.item_id),
                ]
              : [],
          ),
        ...packContents.map((content) => content.item_id),
        ...randomOutcomes.map((outcome) => outcome.item_id),
        ...chestRewards.map((reward) => reward.item_id),
      ].filter((id): id is string => Boolean(id)),
    ),
    monsterImagePaths: getEntityImagePaths(
      db,
      "monster",
      [
        ...sources.monsters.map((source) => source.monster_id),
        ...sources.altars.map((source) => source.final_wave_boss_id),
        ...fatecharmBosses.map((boss) => boss.id),
      ].filter((id): id is string => Boolean(id)),
    ),
    resourceImagePaths: getEntityImagePaths(
      db,
      "gathering_resource",
      sources.gathers.map((gather) => gather.resource_id),
    ),
    questDetails,
    npcImagePaths: getEntityImagePaths(db, "npc", [
      ...Object.values(questDetails).flatMap(({ givers }) =>
        givers.map((npc) => npc.id),
      ),
      ...sources.vendors.map((source) => source.npc_id),
      ...[
        ...augmenters,
        ...essenceTraders,
        ...priestesses,
        ...veteranMasters,
      ].map((npc) => npc.id),
    ]),
    item,
    fatecharmZone,
    fatecharmBosses,
    augmentChains,
    maxLevel: progression.max_level,
    chestRewards,
    consumableBuffEffect,
    regionalCooking: getItemRegionalCooking(item.id),
    description,
    title,
    sources,
    usages,
    coverage,
    redactedRecipes,
    redactedQuests,
    acquisitionNotes,
    furnitureRole: furniture?.role,
    foodBuffUsesTavernSpirit,
    blockedDuringSeasons,
    hasMapLocation,
    mapLinks,
    fishing_role: fishingRole,
    craftingLinks: craftedProfessions(item.id, sources.recipes),
    fishing_effect: fishingEffect,
    recipeMaterials,
    taughtRecipes,
    randomOutcomes,
    packContents,
    treasureLocation,
    essenceTraders,
    workstation,
    veteranMasters,
    augmenters,
    priestesses,
    visualAsset,
    itemIconPaths,
    petVisualAsset,
  };
};

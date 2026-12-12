import { getDb } from "#lib/db.server.ts";
import type { PageServerLoad } from "./$types";
import { getItemIconPaths } from "#lib/server/item-icon-paths.ts";
import { loadAcquisition } from "#lib/server/acquisition.ts";
import { loadBestPickaxe } from "#lib/server/item-sources.ts";
import { loadAcquisitionItems } from "#lib/acquisition/items.ts";
import type { MethodView } from "#lib/acquisition/types.ts";
import {
  getItemSourceSummaries,
  getMinimumSourceLevel,
  groupItemSourceSummaries,
  type ItemSourceSummary,
} from "#lib/server/item-source-summary.ts";
import { summarizePrimaryRewards } from "#lib/utils/primary-rewards.ts";
import {
  BASELINE_ASSUMPTIONS,
  calculateMethodProbabilities,
} from "#lib/acquisition/rules.ts";

export const prerender = true;

interface OreZone {
  zone_id: string;
  zone_name: string;
  node_count: number;
}

interface OreGem {
  item_id: string;
  item_name: string;
  quality: number;
  tooltip_html: string | null;
  chance: number | null;
}

interface MiningOre {
  id: string;
  name: string;
  tier: number;
  respawn_time: number;
  gathering_exp: number;
  reward_item_id: string | null;
  reward_item_name: string | null;
  reward_amount: number | null;
  node_count: number;
  zones: OreZone[];
  gems: OreGem[];
  recipe_count: number;
}

interface Pickaxe {
  id: string;
  name: string;
  quality: number;
  /** Added to the mining success chance. */
  mining_success_bonus: number;
  tooltip_html: string | null;
  source_groups: {
    type: ItemSourceSummary["type"];
    sources: ItemSourceSummary[];
  }[];
  min_source_level: number | null;
}

interface OreQuest {
  quest_id: string;
  quest_name: string;
  ore_id: string;
  ore_name: string;
  amount: number;
  purpose: string;
  level_recommended: number;
  veteran_level_recommended: number;
}

interface OreVendor {
  npc_id: string;
  npc_name: string;
  ore_name: string;
}

interface MiningPageData {
  profession: {
    id: string;
    name: string;
    description: string;
    category: string;
    max_level: number;
    achievement_id: string;
    achievement_name: string;
  };
  ores: MiningOre[];
  pickaxes: Pickaxe[];
  quests: OreQuest[];
  vendors: OreVendor[];
  itemIconPaths: Record<string, string | null>;
  totalNodes: number;
}

interface RawOre {
  id: string;
  name: string;
  tier: number;
  respawn_time: number;
  gathering_exp: number;
}

export const load: PageServerLoad = async (): Promise<MiningPageData> => {
  const db = getDb();

  const profession = db
    .prepare(
      `
    SELECT
      id,
      name,
      description,
      category,
      max_level,
      achievement_id,
      (SELECT name FROM achievements WHERE id = achievement_id) AS achievement_name
    FROM professions
    WHERE id = 'mining'
  `,
    )
    .get() as MiningPageData["profession"];

  const rawOres = db
    .prepare(
      `
    SELECT
      gr.id,
      gr.name,
      gr.level AS tier,
      gr.respawn_time,
      gr.gathering_exp
    FROM gathering_resources gr
    WHERE gr.is_mineral = 1
    ORDER BY gr.level
  `,
    )
    .all() as RawOre[];
  const mineralSpawns = db
    .prepare(
      "SELECT spawn.id FROM gathering_resource_spawns spawn JOIN gathering_resources resource ON resource.id = spawn.resource_id WHERE resource.is_mineral = 1",
    )
    .all() as { id: string }[];
  const oreAcquisition = await loadAcquisition(db, {
    kind: "providers",
    providers: mineralSpawns.map(({ id }) => ({
      kind: "resource_spawns",
      id,
    })),
  });

  const zoneStatement = db.prepare(
    `
    SELECT
      z.id AS zone_id,
      z.name AS zone_name,
      COUNT(*) AS node_count
    FROM gathering_resource_spawns s
    JOIN zones z ON z.id = s.zone_id
    WHERE s.resource_id = ?
    GROUP BY z.id, z.name
    ORDER BY node_count DESC, z.name
  `,
  );

  const recipeCountStatement = db.prepare(
    `
    SELECT COUNT(DISTINCT detail.id) AS count
    FROM acquisition_inputs input
    JOIN acquisition_cost_groups cost ON cost.id = input.cost_group_id
    JOIN acquisition_recipe_details detail ON detail.id = cost.method_id
    WHERE input.item_id IN (SELECT value FROM json_each(?)) AND input.withheld = 0
  `,
  );

  const oreItems = await loadAcquisitionItems(
    async (sql, params) =>
      db.prepare(sql).all(...params) as Record<string, unknown>[],
    oreAcquisition,
  );
  const methodsByResource = new Map<string, MethodView[]>();
  for (const method of oreAcquisition.methodViews.values()) {
    if (
      method.kind !== "gather" ||
      typeof method.detail.resource_id !== "string"
    )
      continue;
    const list = methodsByResource.get(method.detail.resource_id) ?? [];
    list.push(method);
    methodsByResource.set(method.detail.resource_id, list);
  }
  const bestPickaxe = loadBestPickaxe(db);
  const gemOutcomesByMethod = new Map(
    [...oreAcquisition.methodViews.values()].map((method) => {
      const row = oreAcquisition.methods.get(method.methodId);
      if (!row) throw new Error(`Missing mineral method ${method.methodId}`);
      return [
        method.methodId,
        calculateMethodProbabilities(oreAcquisition.rows, row, method.detail, {
          assumptions: {
            ...BASELINE_ASSUMPTIONS,
            scenario: "entered",
            professionFraction: 1,
            toolQuality: 4,
            toolSuccessBonus: bestPickaxe.successBonus,
          },
        }),
      ] as const;
    }),
  );
  const ores: MiningOre[] = rawOres.map((ore) => {
    const methods = methodsByResource.get(ore.id) ?? [];
    const primaryRewards = summarizePrimaryRewards(methods, oreItems);
    const primaryIds = new Set(
      primaryRewards.flatMap((reward) =>
        reward.itemId ? [reward.itemId] : [],
      ),
    );
    const zones = zoneStatement.all(ore.id) as OreZone[];
    const recipeCount = recipeCountStatement.get(
      JSON.stringify([...primaryIds]),
    ) as { count: number };
    const gemIds = new Set(
      methods.flatMap((method) =>
        (gemOutcomesByMethod.get(method.methodId) ?? []).flatMap((result) =>
          result.target.kind === "item" && !primaryIds.has(result.target.itemId)
            ? [result.target.itemId]
            : [],
        ),
      ),
    );
    const probability = (method: MethodView, itemId: string) => {
      const outcomes = (gemOutcomesByMethod.get(method.methodId) ?? []).filter(
        (result) =>
          result.target.kind === "item" &&
          result.target.itemId === itemId &&
          result.event === "attempt",
      );
      if (!outcomes.length) return 0;
      return outcomes.some((result) => result.probability === null)
        ? null
        : outcomes.reduce((sum, result) => sum + result.probability!, 0);
    };
    const gems: OreGem[] = [...gemIds]
      .map((itemId) => {
        const item = oreItems[itemId];
        if (!item) throw new Error(`Missing mineral outcome item ${itemId}`);
        return {
          item_id: itemId,
          item_name: item.name,
          quality: item.quality,
          tooltip_html: item.tooltip_html,
          chance: (() => {
            const values = [
              ...new Set(methods.map((method) => probability(method, itemId))),
            ];
            return values.length === 1 ? values[0] : null;
          })(),
        };
      })
      .sort((a, b) => a.item_name.localeCompare(b.item_name));
    return {
      ...ore,
      reward_item_id: primaryRewards[0]?.itemId ?? null,
      reward_item_name: primaryRewards[0]?.itemName ?? null,
      reward_amount:
        primaryRewards[0]?.quantity.kind === "exact"
          ? primaryRewards[0].quantity.value
          : null,
      zones,
      node_count: zones.reduce((total, zone) => total + zone.node_count, 0),
      gems,
      recipe_count: recipeCount.count,
    };
  });

  const rawPickaxes = db
    .prepare(
      `
    SELECT id, name, quality, weapon_mining_success_bonus AS mining_success_bonus,
      tooltip_html
    FROM items
    WHERE weapon_category = 'Pickaxe'
    ORDER BY quality
  `,
    )
    .all() as Omit<Pickaxe, "source_groups" | "min_source_level">[];

  const pickaxeSources = groupItemSourceSummaries(
    await getItemSourceSummaries(
      db,
      rawPickaxes.map((pickaxe) => pickaxe.id),
    ),
  );
  const pickaxes: Pickaxe[] = rawPickaxes.map((pickaxe) => {
    const sources = pickaxeSources.get(pickaxe.id) ?? [];
    const byType = new Map<ItemSourceSummary["type"], ItemSourceSummary[]>();
    for (const source of sources) {
      const group = byType.get(source.type) ?? [];
      group.push(source);
      byType.set(source.type, group);
    }
    return {
      ...pickaxe,
      source_groups: [...byType].map(([type, sources]) => ({ type, sources })),
      min_source_level: getMinimumSourceLevel(sources),
    };
  });

  const quests = db
    .prepare(
      `
    SELECT
      objective.quest_id,
      q.name AS quest_name,
      item.item_id AS ore_id,
      i.name AS ore_name,
      objective.amount,
      CASE objective.role
        WHEN 'gather_counter' THEN 'Gather'
        WHEN 'equipped' THEN 'Equip'
        ELSE CASE WHEN q.remove_items_on_complete THEN 'Deliver' ELSE 'Have' END
      END AS purpose,
      q.level_recommended,
      q.veteran_level_recommended
    FROM quest_objectives objective
    JOIN quest_objective_items item ON item.id = objective.id
    JOIN quests q ON q.id = objective.quest_id
    JOIN items i ON i.id = item.item_id
    WHERE objective.withheld = 0
      AND item.item_id IN (SELECT output.item_id FROM acquisition_outputs output JOIN acquisition_resource_details d ON d.id = output.method_id JOIN gathering_resources gr ON gr.id = d.resource_id WHERE gr.is_mineral = 1 AND output.yield_rule != 'pool' AND output.withheld = 0)
    ORDER BY q.level_recommended, q.veteran_level_recommended, q.name
  `,
    )
    .all() as OreQuest[];

  const vendors = db
    .prepare(
      `
    SELECT
      n.id AS npc_id,
      n.name AS npc_name,
      i.name AS ore_name
    FROM acquisition_vendor_details detail
    JOIN acquisition_providers_npcs provider ON provider.method_id = detail.id
    JOIN npcs n ON n.id = provider.npc_id
    JOIN items i ON i.id = detail.offered_item_id
    WHERE i.id IN (SELECT output.item_id FROM acquisition_outputs output JOIN acquisition_resource_details d ON d.id = output.method_id JOIN gathering_resources gr ON gr.id = d.resource_id WHERE gr.is_mineral = 1 AND output.yield_rule != 'pool' AND output.withheld = 0)
    ORDER BY n.name, i.name
  `,
    )
    .all() as OreVendor[];

  const itemIconPaths = getItemIconPaths(db, [
    ...pickaxes.map((pickaxe) => pickaxe.id),
    ...ores.flatMap((ore) => ore.gems.map((gem) => gem.item_id)),
  ]);

  return {
    profession,
    ores,
    pickaxes,
    itemIconPaths,
    quests,
    vendors,
    totalNodes: ores.reduce((total, ore) => total + ore.node_count, 0),
  };
};

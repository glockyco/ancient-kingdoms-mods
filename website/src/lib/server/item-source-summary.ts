import { getEntityImagePaths } from "./entity-image-paths.ts";
import type Database from "better-sqlite3";
import type { ItemSourceType } from "#lib/constants/source-types.ts";
import type {
  AcquisitionModel,
  MethodKind,
  MethodView,
  NamedEntityTable,
} from "#lib/acquisition/types.ts";
import {
  projectItemSources,
  projectItemSeasons,
  projectMethodSeasons,
} from "#lib/acquisition/projections.ts";
import {
  isAltarTierReward,
  sourceEntity,
} from "#lib/acquisition/item-sources.ts";
import { loadItemSourceModel } from "./item-sources.ts";
import { SEASONS, type Season } from "#lib/data/seasonal-events.ts";
import { formatNumber } from "#lib/utils/format.ts";

export interface ItemSourceSummary {
  item_id: string;
  type: ItemSourceType;
  id: string;
  name: string;
  source_level: number | null;
  seasons: readonly Season[];
}

type NamedSource = Pick<ItemSourceSummary, "type" | "id" | "name">;
interface SourceContext {
  model: AcquisitionModel;
  method: MethodView;
  itemId: string;
}

/** A source that is an entity with a name. */
function named(
  { model }: SourceContext,
  type: ItemSourceType,
  table: NamedEntityTable,
  id: unknown,
): NamedSource[] {
  return [
    {
      type,
      id: String(id),
      name: String(sourceEntity(model, table, id)?.name ?? id ?? ""),
    },
  ];
}

function serviceNpcs({ method }: SourceContext): NamedSource[] {
  return method.providers.flatMap(({ ref, name }) =>
    ref.kind === "npcs" ? [{ type: "special", id: ref.id, name }] : [],
  );
}

function inputItems(source: SourceContext): NamedSource[] {
  return source.method.costGroups
    .flatMap((group) => group.inputs)
    .flatMap((input) => {
      if (!input.item_id) return [];
      const [item] = named(source, "merge", "items", input.item_id);
      return source.method.kind === "fragment"
        ? [
            {
              ...item,
              name: `Combine ${formatNumber(input.amount)} ${item.name}`,
            },
          ]
        : [item];
    });
}

const quest = (source: SourceContext) =>
  named(source, "quest", "quests", source.method.detail.quest_id);

/** What names the source for each kind of method, or null for a kind that no list names. */
const NAMES: Record<
  MethodKind,
  ((source: SourceContext) => NamedSource[]) | null
> = {
  kill: (source) => {
    const { altar_id, monster_id } = source.method.detail;
    return isAltarTierReward(source.method, source.itemId)
      ? named(source, "altar", "altars", altar_id)
      : named(source, "drop", "monsters", monster_id);
  },
  vendor: (source) => {
    const seasons = projectMethodSeasons(source.model, source.method);
    return seasons.length
      ? seasons.map((season) => ({
          type: "seasonal",
          id: SEASONS[season].anchor,
          name: SEASONS[season].name,
        }))
      : named(source, "vendor", "npcs", source.method.detail.npc_id);
  },
  market: () => [
    { type: "market", id: "milldenn-market", name: "Milldenn Market" },
  ],
  quest_accept: quest,
  quest_complete: quest,
  recipe: (source) => {
    const d = source.method.detail;
    const [{ name }] = named(
      source,
      "crafting",
      "items",
      d.declared_result_item_id,
    );
    return [
      {
        type: d.alchemy_recipe_id
          ? "alchemy"
          : d.scribing_recipe_id
            ? "scribing"
            : "crafting",
        id: String(
          d.crafting_recipe_id ?? d.alchemy_recipe_id ?? d.scribing_recipe_id,
        ),
        name,
      },
    ];
  },
  gather: (source) => {
    const { resource_kind, resource_id } = source.method.detail;
    return resource_kind === "fishing"
      ? [{ type: "fishing", id: "fishing", name: "Fishing" }]
      : named(source, "gather", "gathering_resources", resource_id);
  },
  world_chest: (source) =>
    named(source, "chest", "chests", source.method.detail.chest_id),
  portable_chest: (source) =>
    named(source, "random", "items", source.method.detail.item_id),
  pack_use: (source) =>
    named(source, "pack", "items", source.method.detail.item_id),
  merge: inputItems,
  fragment: inputItems,
  augment_upgrade: (source) => {
    const id = source.method.detail.predecessor_item_id;
    return id ? named(source, "augment_upgrade", "items", id) : [];
  },
  treasure_dig: (source) => {
    const id = source.method.detail.map_item_id;
    return id ? named(source, "treasure_map", "items", id) : [];
  },
  essence: serviceNpcs,
  blessing: serviceNpcs,
  creation: ({ itemId }) => [
    { type: "starter", id: itemId, name: "New character" },
  ],
  altar_activate: null,
  chambers_guardian: null,
  cap_xp: null,
  housing: null,
};

export function itemSourceSummariesFromModel(
  model: AcquisitionModel,
  itemIds: readonly string[],
): ItemSourceSummary[] {
  const rows: ItemSourceSummary[] = [];
  for (const itemId of itemIds) {
    const view = projectItemSources(model, itemId);
    const awards = new Set(view.methods.map((method) => method.methodId));
    const methods = new Map<string, MethodView>();
    for (const method of [...view.methods, ...view.inspection.offeredAssets])
      if (method.rooted) methods.set(method.methodId, method);
    const add = (method: MethodView, sources: NamedSource[]) => {
      for (const source of sources)
        rows.push({
          item_id: itemId,
          ...source,
          seasons:
            method.kind === "pack_use"
              ? projectItemSeasons(model, String(method.detail.item_id))
              : projectMethodSeasons(model, method),
          source_level: awards.has(method.methodId)
            ? method.sourceLevelHint
            : null,
        });
    };
    for (const method of methods.values())
      add(method, NAMES[method.kind]?.({ model, method, itemId }) ?? []);
    for (const method of view.inspection.parentAwards)
      add(
        method,
        named(
          { model, method, itemId },
          "drop",
          "monsters",
          method.detail.monster_id,
        ),
      );
  }
  const summaries = new Map<string, ItemSourceSummary>();
  for (const row of rows) {
    const key = `${row.item_id}:${row.type}:${row.id}:${row.seasons.join(",")}`;
    const existing = summaries.get(key);
    if (!existing) summaries.set(key, row);
    else existing.source_level = getMinimumSourceLevel([existing, row]);
  }
  return [...summaries.values()].sort(
    (a, b) =>
      a.item_id.localeCompare(b.item_id) ||
      (a.source_level ?? Infinity) - (b.source_level ?? Infinity) ||
      a.name.localeCompare(b.name),
  );
}

export async function getItemSourceSummaries(
  db: Database.Database,
  itemIds: string[],
): Promise<ItemSourceSummary[]> {
  if (!itemIds.length) return [];
  return itemSourceSummariesFromModel(
    await loadItemSourceModel(db, itemIds),
    itemIds,
  );
}
export function groupItemSourceSummaries(
  rows: ItemSourceSummary[],
): Map<string, ItemSourceSummary[]> {
  const grouped = new Map<string, ItemSourceSummary[]>();
  for (const row of rows) {
    const existing = grouped.get(row.item_id);
    if (existing) existing.push(row);
    else grouped.set(row.item_id, [row]);
  }
  return grouped;
}
export function getMinimumSourceLevel(
  sources: Pick<ItemSourceSummary, "source_level">[],
): number | null {
  const levels = sources.flatMap((source) =>
    source.source_level === null ? [] : [source.source_level],
  );
  return levels.length ? Math.min(...levels) : null;
}

export function sourcePortraits(
  db: Database.Database,
  sources: ItemSourceSummary[],
) {
  return {
    npc: getEntityImagePaths(
      db,
      "npc",
      sources.filter((s) => s.type === "vendor").map((s) => s.id),
    ),
    monster: getEntityImagePaths(
      db,
      "monster",
      sources.filter((s) => s.type === "drop").map((s) => s.id),
    ),
  };
}

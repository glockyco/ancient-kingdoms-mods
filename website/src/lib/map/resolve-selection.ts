/**
 * Unified Selection Resolution System
 *
 * Centralizes all selection logic in one place. All entry points (click, search,
 * URL restoration, popup links) use these functions to determine:
 * - What popup to show
 * - What entities to highlight on the map
 */

import type { AcquisitionModel } from "#lib/acquisition/types.ts";
import type {
  MapEntityData,
  AnyMapEntity,
  ParentZoneBoundary,
} from "#lib/types/map.ts";
import { query } from "#lib/db.ts";
import { selectionForType } from "./selection";
import {
  loadBrowserAcquisition,
  itemMapLocations,
  MAP_PROVIDER_CATEGORY,
} from "./acquisition";

// ============================================================================
// Types
// ============================================================================

/** Physical entity popup - entity object available */
interface EntityPopup {
  /** Direct activation identifies a placement even when the URL names a group. */
  pickedPlacement?: boolean;
  type: "entity";
  entity: AnyMapEntity;
}

/** Zone popup */
interface ZonePopup {
  type: "zone";
  zone: ParentZoneBoundary;
}

/** Virtual entity popup - no map position, load data by ID */
interface VirtualPopup {
  type: "item" | "quest" | "monster";
  id: string;
}

/** Highlightable categories (physical entities that can be highlighted on map) */
export type HighlightCategory =
  | "monster"
  | "npc"
  | "altar"
  | "portal"
  | "chest"
  | "treasure"
  | "house"
  | "market_stall"
  | "resource"
  | "crafting";

/** Override group for virtual entity highlighting */
export interface OverrideGroup {
  ids: string[];
  category: HighlightCategory;
  exactPlacement?: boolean;
}

/** What to highlight on the map */
interface SelectionHighlight {
  /** ID for EntityIndex lookup (via computeSelectionData) */
  entityId: string;
  /** Type/category for EntityIndex lookup */
  entityType: string;
  /** Override groups for virtual entities (multiple categories of entities to highlight) */
  overrideGroups?: OverrideGroup[];
}

/** Result of selection resolution */
export interface ResolvedSelection {
  itemModel?: AcquisitionModel;
  /** What popup to show */
  popup: EntityPopup | ZonePopup | VirtualPopup | null;
  /** Requested physical identity, independent of template/group popup data. */
  selectionId?: string;
  /** What to highlight on the map */
  highlight: SelectionHighlight | null;
}

// ============================================================================
// Main Resolution Functions
// ============================================================================

/**
 * Resolve selection for physical entities (synchronous).
 * Returns what popup to show and what to highlight.
 */
export function resolvePhysicalSelection(
  category: string,
  id: string,
  entityData: MapEntityData,
): ResolvedSelection {
  if (category === "zone") return resolveZoneSelection(id, entityData);
  const owner = selectionForType(category);
  if (!owner) return { popup: null, highlight: null };
  const resolved = owner.resolve(id, entityData);
  if (resolved.popup?.type === "entity") resolved.selectionId = id;
  return resolved;
}

/** Highlight groups for every place on the map where the items are obtained or used. */
function itemOverrideGroups(
  model: Awaited<ReturnType<typeof loadBrowserAcquisition>>,
  itemIds: readonly string[],
): OverrideGroup[] {
  const groups = new Map<HighlightCategory, Set<string>>();
  for (const itemId of itemIds) {
    for (const location of itemMapLocations(model, itemId)) {
      const category = MAP_PROVIDER_CATEGORY[location.provider.kind];
      if (!category || category === "item") continue;
      const ids = groups.get(category) ?? new Set<string>();
      if (category === "monster" && location.approximate) {
        for (const methodId of location.methodIds) {
          const method = model.methodViews.get(methodId);
          ids.add(
            method?.kind === "kill" &&
              method.detail.event_kind === "placeholder"
              ? methodId
              : location.provider.id,
          );
        }
      } else {
        ids.add(location.provider.id);
      }
      groups.set(category, ids);
    }
  }
  return [...groups].map(([category, ids]) => ({
    category,
    ids: [...ids],
    exactPlacement: category === "monster" || category === "resource",
  }));
}

/**
 * Resolve selection for virtual entities (async - needs DB query).
 * Returns what popup to show and what physical entities to highlight.
 */
export async function resolveVirtualSelection(
  category: "item" | "quest",
  id: string,
): Promise<ResolvedSelection> {
  if (category === "item") {
    const model = await loadBrowserAcquisition({
      kind: "items",
      itemIds: [id],
    });
    const overrideGroups = itemOverrideGroups(model, [id]);
    return {
      popup: { type: "item", id },
      itemModel: model,
      highlight:
        overrideGroups.length > 0
          ? { entityId: id, entityType: "item", overrideGroups }
          : null,
    };
  }

  if (category === "quest") {
    // A quest shows where to take it, where to do each objective and where to
    // turn it in: its NPCs, every spawn of a monster to kill, and every place
    // to get an objective item. A discovery area is drawn by the quest popup.
    const [npcIds, monsterIds, itemIds] = await Promise.all([
      queryQuestNpcs(id),
      queryQuestObjectiveTargets(id, "quest_objective_monsters", "monster_id"),
      queryQuestObjectiveTargets(id, "quest_objective_items", "item_id"),
    ]);
    const overrideGroups: OverrideGroup[] = [
      ...(npcIds.length ? [{ ids: npcIds, category: "npc" as const }] : []),
      ...(monsterIds.length
        ? [{ ids: monsterIds, category: "monster" as const }]
        : []),
      ...(itemIds.length
        ? itemOverrideGroups(
            await loadBrowserAcquisition({ kind: "items", itemIds }),
            itemIds,
          )
        : []),
    ];
    return {
      popup: { type: "quest", id },
      highlight:
        overrideGroups.length > 0
          ? { entityId: id, entityType: "quest", overrideGroups }
          : null,
    };
  }

  return { popup: null, highlight: null };
}

function resolveZoneSelection(
  zoneId: string,
  entityData: MapEntityData,
): ResolvedSelection {
  const zone = entityData.parentZones.find((z) => z.zoneId === zoneId);

  if (zone) {
    return {
      popup: { type: "zone", zone },
      highlight: null, // Zones don't highlight entities
    };
  }

  return { popup: null, highlight: null };
}

// ============================================================================
// Database Query Helpers (for virtual entities)
// ============================================================================

async function queryQuestNpcs(questId: string): Promise<string[]> {
  const rows = await query<{ npc_id: string }>(
    `SELECT DISTINCT m.npc_id FROM npc_quest_memberships m
     JOIN npc_spawns ns ON ns.id=m.npc_spawn_id
     WHERE m.quest_id=? AND ns.position_x IS NOT NULL AND ns.position_y IS NOT NULL
     ORDER BY m.npc_id`,
    [questId],
  );
  return rows.map((row) => row.npc_id);
}

/** Monsters or items a quest's published objectives name. */
async function queryQuestObjectiveTargets(
  questId: string,
  table: "quest_objective_monsters" | "quest_objective_items",
  column: "monster_id" | "item_id",
): Promise<string[]> {
  const rows = await query<{ target: string }>(
    `SELECT DISTINCT t.${column} AS target FROM quest_objectives o
     JOIN ${table} t ON t.id=o.id
     WHERE o.quest_id=? AND o.withheld=0 AND t.${column} IS NOT NULL
     ORDER BY target`,
    [questId],
  );
  return rows.map((row) => row.target);
}

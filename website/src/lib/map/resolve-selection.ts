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
  GatheringMapEntity,
} from "#lib/types/map.ts";
import { query } from "#lib/db.ts";
import type { EntityId } from "#lib/entities/registry.ts";
import { resolveMapEntityType } from "./selection";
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
  const entityType = resolveMapEntityType(category);
  const resolver = entityType
    ? PHYSICAL_SELECTION_BY_ENTITY[entityType]
    : undefined;
  const resolved: ResolvedSelection = resolver
    ? resolver(id, entityData)
    : { popup: null, highlight: null };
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

// ============================================================================
// Category-Specific Resolution Functions
// ============================================================================

/**
 * Resolve monster selection.
 * Monsters without map positions (altar-only, excluded zones) still show
 * EntityPopup but highlight related altars if available.
 */
function resolveMonsterSelection(
  monsterId: string,
  entityData: MapEntityData,
): ResolvedSelection {
  // Popup-only definitions have the template id. They must not shadow a
  // positioned event marker or a visible spawn in another zone.
  const exactSpawn = entityData.monsters.find(
    (m) => m.id === monsterId && m.id !== m.monsterId,
  );
  const monster =
    exactSpawn ??
    entityData.monsters.find(
      (m) => m.monsterId === monsterId && m.position !== null,
    ) ??
    entityData.monsters.find((m) => m.monsterId === monsterId);

  if (!monster) {
    return { popup: null, highlight: null };
  }

  // Check if monster has a map position
  const hasPosition = monster.position !== null;

  if (hasPosition) {
    // Placement links highlight one spawn. Template links highlight the group.
    return {
      popup: { type: "entity", entity: monster },
      highlight: exactSpawn
        ? {
            entityId: monsterId,
            entityType: "monster",
            overrideGroups: [
              { ids: [monsterId], category: "monster", exactPlacement: true },
            ],
          }
        : { entityId: monsterId, entityType: "monster" },
    };
  }

  // Monster has no position - check if it spawns in an altar (pre-computed in entity data)
  if (monster.altarIds && monster.altarIds.length > 0) {
    // Show monster popup, highlight the altar(s) where it spawns
    return {
      popup: { type: "entity", entity: monster },
      highlight: {
        entityId: monsterId,
        entityType: "monster",
        overrideGroups: [{ ids: monster.altarIds, category: "altar" }],
      },
    };
  }

  // Monster has no position and no altar - just show popup, no highlight
  // (e.g., Temple of Valaark monsters)
  return {
    popup: { type: "entity", entity: monster },
    highlight: null,
  };
}

/**
 * Resolve NPC selection.
 */
function resolveNpcSelection(
  npcId: string,
  entityData: MapEntityData,
): ResolvedSelection {
  const npc = entityData.npcs.find(
    (n) => n.id === npcId && n.position !== null,
  );

  if (npc) {
    return {
      popup: { type: "entity", entity: npc },
      highlight: { entityId: npcId, entityType: "npc" },
    };
  }

  return { popup: null, highlight: null };
}

/**
 * Resolve zone selection.
 */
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

/**
 * Resolve altar selection.
 */
function resolveAltarSelection(
  altarId: string,
  entityData: MapEntityData,
): ResolvedSelection {
  const altar = entityData.altars.find(
    (a) => a.id === altarId && a.position !== null,
  );

  if (altar) {
    return {
      popup: { type: "entity", entity: altar },
      highlight: { entityId: altarId, entityType: "altar" },
    };
  }

  return { popup: null, highlight: null };
}

function resolveTrapSelection(
  trapId: string,
  entityData: MapEntityData,
): ResolvedSelection {
  const trap = entityData.traps.find(
    (t) => t.id === trapId && t.position !== null,
  );

  if (trap) {
    return {
      popup: { type: "entity", entity: trap },
      highlight: { entityId: trapId, entityType: "trap" },
    };
  }

  return { popup: null, highlight: null };
}

/**
 * Resolve portal selection.
 */
function resolvePortalSelection(
  portalId: string,
  entityData: MapEntityData,
): ResolvedSelection {
  const portal = entityData.portals.find(
    (p) => p.id === portalId && p.position !== null,
  );

  if (portal) {
    return {
      popup: { type: "entity", entity: portal },
      highlight: { entityId: portalId, entityType: "portal" },
    };
  }

  return { popup: null, highlight: null };
}

/**
 * Resolve chest selection.
 * Chests without map positions (excluded zones) still show popup but no highlight.
 */
function resolveChestSelection(
  chestId: string,
  entityData: MapEntityData,
): ResolvedSelection {
  // Find ANY chest with this id (may have position or not)
  const chest = entityData.chests.find((c) => c.id === chestId);

  if (!chest) {
    return { popup: null, highlight: null };
  }

  // Check if chest has a map position
  const hasPosition = chest.position !== null;

  if (hasPosition) {
    return {
      popup: { type: "entity", entity: chest },
      highlight: { entityId: chestId, entityType: "chest" },
    };
  }

  // Chest has no position (excluded zone) - just show popup, no highlight
  return {
    popup: { type: "entity", entity: chest },
    highlight: null,
  };
}

/**
 * Resolve house selection.
 */
function resolveHouseSelection(
  houseId: string,
  entityData: MapEntityData,
): ResolvedSelection {
  const house = entityData.houses.find((h) => h.id === houseId);

  if (!house) {
    return { popup: null, highlight: null };
  }

  if (house.position !== null) {
    return {
      popup: { type: "entity", entity: house },
      highlight: { entityId: houseId, entityType: "house" },
    };
  }

  return {
    popup: { type: "entity", entity: house },
    highlight: null,
  };
}

function resolveMarketStallSelection(
  stallId: string,
  entityData: MapEntityData,
): ResolvedSelection {
  const stall = entityData.market_stalls.find((row) => row.id === stallId);
  if (!stall) return { popup: null, highlight: null };
  // A stall stands for the market: a link to it shows all of its stalls.
  const stallIds = entityData.market_stalls
    .filter((row) => row.position)
    .map((row) => row.id);
  return {
    popup: { type: "entity", entity: stall },
    highlight: stall.position
      ? {
          entityId: stallId,
          entityType: "market_stall",
          overrideGroups: [{ ids: stallIds, category: "market_stall" }],
        }
      : null,
  };
}

/**
 * Resolve shrine selection.
 */
function resolveShrineSelection(
  shrineId: string,
  entityData: MapEntityData,
): ResolvedSelection {
  const shrine = entityData.shrines.find((s) => s.id === shrineId);
  if (!shrine) {
    return { popup: null, highlight: null };
  }
  return {
    popup: { type: "entity", entity: shrine },
    highlight: { entityId: shrineId, entityType: "virtue_shrine" },
  };
}

/**
 * Resolve treasure dig location selection.
 */
function resolveTreasureSelection(
  treasureId: string,
  entityData: MapEntityData,
): ResolvedSelection {
  const treasure = entityData.treasure.find(
    (t) => t.id === treasureId && t.position !== null,
  );

  if (treasure) {
    return {
      popup: { type: "entity", entity: treasure },
      highlight: { entityId: treasureId, entityType: "treasure" },
    };
  }

  return { popup: null, highlight: null };
}

/**
 * Resolve gathering resource selection.
 */
function resolveGatheringSelection(
  resourceId: string,
  entityData: MapEntityData,
): ResolvedSelection {
  const exactResource = entityData.gathering.find(
    (g) => g.id === resourceId,
  ) as GatheringMapEntity | undefined;
  const candidates = entityData.gathering.filter(
    (g) => g.selectionGroupId === resourceId || g.resourceId === resourceId,
  );
  const resource =
    exactResource ??
    candidates.find((g) => g.position !== null) ??
    candidates[0];

  if (!resource) {
    return { popup: null, highlight: null };
  }

  return {
    popup: { type: "entity", entity: resource },
    highlight:
      resource.position !== null
        ? exactResource
          ? {
              entityId: resourceId,
              entityType: "resource",
              overrideGroups: [
                {
                  ids: [resourceId],
                  category: "resource",
                  exactPlacement: true,
                },
              ],
            }
          : { entityId: resourceId, entityType: "resource" }
        : null,
  };
}

/**
 * Resolve crafting station selection.
 */
function resolveCraftingSelection(
  craftingId: string,
  entityData: MapEntityData,
): ResolvedSelection {
  const station = entityData.crafting.find(
    (c) => c.id === craftingId && c.position !== null,
  );

  if (station) {
    return {
      popup: { type: "entity", entity: station },
      highlight: { entityId: craftingId, entityType: "crafting" },
    };
  }

  return { popup: null, highlight: null };
}

/** Physical popup/highlight handlers keyed by entity-registry family. */
type PhysicalSelectionResolver = (
  id: string,
  entityData: MapEntityData,
) => ResolvedSelection;

const PHYSICAL_SELECTION_BY_ENTITY: Partial<
  Record<EntityId, PhysicalSelectionResolver>
> = {
  monster: resolveMonsterSelection,
  npc: resolveNpcSelection,
  zone: resolveZoneSelection,
  altar: resolveAltarSelection,
  trap: resolveTrapSelection,
  portal: resolvePortalSelection,
  chest: resolveChestSelection,
  treasure: resolveTreasureSelection,
  house: resolveHouseSelection,
  market_stall: resolveMarketStallSelection,
  virtue_shrine: resolveShrineSelection,
  gathering_resource: resolveGatheringSelection,
  crafting_station: resolveCraftingSelection,
  alchemy_table: resolveCraftingSelection,
  scribing_table: resolveCraftingSelection,
};

// ============================================================================
// Database Query Helpers (for virtual entities)
// ============================================================================

async function queryQuestNpcs(questId: string): Promise<string[]> {
  const rows = await query<{ npc_id: string }>(
    `SELECT DISTINCT m.npc_id FROM npc_quest_memberships m
     JOIN npc_spawns ns ON ns.npc_id=m.npc_id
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

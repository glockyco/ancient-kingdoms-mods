import type { AnyMapEntity, MapEntityData } from "#lib/types/map.ts";
import type { ResolvedSelection } from "./resolve-selection";

type Collection = {
  [K in keyof MapEntityData]: MapEntityData[K] extends AnyMapEntity[]
    ? K
    : never;
}[keyof MapEntityData];

export interface SelectionStrategy {
  index: Collection;
  identity: (row: AnyMapEntity) => string;
  urlType?: string;
  resolve: (id: string, data: MapEntityData) => ResolvedSelection;
}

function byId(index: Collection, entityType: string): SelectionStrategy {
  return {
    index,
    identity: (row) => row.id,
    resolve(id, data) {
      // NPCs can have multiple rows. Prefer a visible placement, but a
      // published definition without coordinates can still show its details.
      const rows = data[index];
      const entity =
        rows.find((row) => row.id === id && row.position !== null) ??
        rows.find((row) => row.id === id);
      if (!entity) return { popup: null, highlight: null };
      return {
        popup: { type: "entity", entity },
        highlight: entity.position ? { entityId: id, entityType } : null,
      };
    },
  };
}

// Subtypes share one strategy. Direct clicks group placements, while an
// explicit placement in a link must survive popup and history updates.
export const physicalSelection = {
  monsters: {
    index: "monsters",
    urlType: "monster",
    identity(row) {
      if (!("monsterId" in row)) throw new TypeError("Expected monster marker");
      return row.monsterId;
    },
    resolve: resolveMonsterSelection,
  },
  gathering: {
    index: "gathering",
    identity(row) {
      if (!("selectionGroupId" in row))
        throw new TypeError("Expected gathering marker");
      return row.selectionGroupId;
    },
    resolve: resolveGatheringSelection,
  },
  market_stalls: {
    index: "market_stalls",
    identity: (row) => row.id,
    resolve: resolveMarketStallSelection,
  },
  npcs: byId("npcs", "npc"),
  portals: byId("portals", "portal"),
  chests: byId("chests", "chest"),
  treasure: byId("treasure", "treasure"),
  altars: byId("altars", "altar"),
  traps: byId("traps", "trap"),
  houses: byId("houses", "house"),
  shrines: byId("shrines", "virtue_shrine"),
  crafting: byId("crafting", "crafting"),
} satisfies Record<Collection, SelectionStrategy>;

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

function resolveGatheringSelection(
  resourceId: string,
  entityData: MapEntityData,
): ResolvedSelection {
  const exactResource = entityData.gathering.find((g) => g.id === resourceId);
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

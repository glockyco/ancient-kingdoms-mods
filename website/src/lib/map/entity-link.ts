import { resolve } from "$app/paths";
import type { EntityId } from "#lib/entities/registry.ts";

export const LEGACY_ENTITY_TYPE_ALIASES = {
  resource: "gathering_resource",
  gathering: "gathering_resource",
  crafting: "crafting_station",
} as const satisfies Record<string, EntityId>;

export type MapLinkType = EntityId | keyof typeof LEGACY_ENTITY_TYPE_ALIASES;

/**
 * Build a URL for navigating to a specific entity on the map.
 * Used for generating href attributes on entity links.
 */
export function buildEntityUrl(
  entityId: string,
  entityType: MapLinkType,
  position?: { x: number; y: number },
): string {
  const params = new URLSearchParams();
  if (entityType === "zone") {
    params.set("szone", entityId);
  } else {
    params.set("entity", entityId);
    params.set("etype", entityType);
  }
  if (position) {
    params.set("x", position.x.toFixed(1));
    params.set("y", position.y.toFixed(1));
  }
  return resolve(`map?${params.toString()}`);
}

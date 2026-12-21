import { expect, test } from "vitest";
import { loadAllMapEntitiesServer } from "#lib/queries/map.server.ts";
import { resolvePhysicalSelection } from "./resolve-selection";
import {
  computeSelectionData,
  computeSelectionFromGroups,
  createEntityIndex,
} from "./selection";

test("template arrivals use visible spawns, event parents and positioned altars even for lootless waves", async () => {
  const map = await loadAllMapEntitiesServer();
  const index = createEntityIndex(map);
  for (const id of [
    "drakeling",
    "magmadrake",
    "keeper_remnant",
    "corrupted_gnome",
    "avatar_of_war",
  ]) {
    const { popup, highlight } = resolvePhysicalSelection("monster", id, map);
    expect(popup, id).toMatchObject({
      type: "entity",
      entity: { monsterId: id },
    });
    expect(highlight, id).not.toBeNull();
    const targets = highlight?.overrideGroups
      ? computeSelectionFromGroups(index, highlight.overrideGroups)
      : computeSelectionData(index, "monster", id);
    expect(targets.length, id).toBeGreaterThan(0);
    expect(
      targets.every((t) => t.position !== null),
      id,
    ).toBe(true);
  }
});

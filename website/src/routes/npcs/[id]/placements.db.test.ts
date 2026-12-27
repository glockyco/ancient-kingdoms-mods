import { expect, it } from "vitest";
import { load } from "./+page.server";
import type { NpcDetailPageData } from "#lib/types/npcs.ts";

const loadNpc = (id: string) =>
  (load as (event: unknown) => Promise<NpcDetailPageData>)({ params: { id } });

it("says which Talindra has the quests, the Health and the messages", async () => {
  const talindra = await loadNpc("talindra_norqirelle");
  expect(talindra.questZones).toEqual(["Twilight Forest"]);
  expect(talindra.placements.map(({ zone_names }) => zone_names)).toEqual([
    ["Trial of the Ancients"],
    ["Twilight Forest"],
  ]);
  expect(talindra.messages.map(({ zones }) => zones)).toEqual([
    ["Twilight Forest"],
  ]);
  expect(
    talindra.reputation.map(({ direction, zones }) => [
      direction,
      zones?.length,
    ]),
  ).toEqual([
    ["improve", 1],
    ["decrease", undefined],
  ]);
});

it("names no zones for an NPC whose placements are equal", async () => {
  const { questZones, placements, messages, reputation } =
    await loadNpc("adventurer_argosh");
  expect(questZones).toBeNull();
  expect(placements).toHaveLength(1);
  expect(messages.every(({ zones }) => zones === null)).toBe(true);
  expect(reputation.every(({ zones }) => zones === undefined)).toBe(true);
});

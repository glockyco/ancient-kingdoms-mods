import { expect, test } from "vitest";
import { getFactionsList, getFactionDetail } from "./factions.server";
test("standing lists agree with published kill and ordinary quest sources", () => {
  for (const faction of getFactionsList()) {
    const detail = getFactionDetail(faction.id)!;
    expect(detail.monstersImprove).toHaveLength(faction.monster_source_count);
    expect(detail.questGrants).toHaveLength(faction.quest_source_count);
    if (faction.id === "elven_kingdom") {
      expect(detail.monstersImprove.map((m) => m.id)).toContain(
        "urzak_the_untamed",
      );
      expect(
        detail.questGrants.find((q) => q.id === "the_alchemist_apprentice_i")
          ?.gain,
      ).toBe(20);
    }
    expect(detail.questGrants.map((q) => q.id)).not.toContain("29_urzak");
  }
});

test("one kill can improve multiple factions and cost standing with another", () => {
  const id = "air_elemental";
  for (const faction of [
    "elven_kingdom",
    "children_of_illithor",
    "army_of_order",
  ]) {
    const gains = getFactionDetail(faction)!.monstersImprove;
    expect(gains.filter((row) => row.id === id)).toHaveLength(1);
  }
  const gods = getFactionDetail("ancient_gods")!;
  expect(gods.monstersDecrease.filter((row) => row.id === id)).toHaveLength(1);
  expect(gods.monstersImprove.some((row) => row.id === id)).toBe(false);
});

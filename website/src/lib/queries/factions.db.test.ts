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

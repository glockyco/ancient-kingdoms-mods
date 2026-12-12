import { achievementOrder } from "#lib/data/achievements/catalog.ts";
import { describe, expect, it } from "vitest";
import {
  achievementGroupOrder,
  getAchievementsPageData,
} from "./achievements-page-data.server";

function findAchievement(id: string) {
  const data = getAchievementsPageData();
  const achievement = data.groups
    .flatMap((group) => group.achievements)
    .find((item) => item.id === id);
  if (!achievement) {
    throw new Error(`Achievement ${id} is unavailable`);
  }
  return achievement;
}

describe("achievements page data", () => {
  it("returns all achievements in six stable groups", () => {
    const data = getAchievementsPageData();

    expect(data.total).toBe(38);
    expect(data.groups.map((group) => group.id)).toEqual(achievementGroupOrder);
    expect(
      data.groups.reduce(
        (total, group) => total + group.achievements.length,
        0,
      ),
    ).toBe(38);
  });

  it("uses the curated order and stable anchors", () => {
    const achievements = getAchievementsPageData().groups.flatMap(
      (group) => group.achievements,
    );

    expect(achievements.map((achievement) => achievement.id)).toEqual(
      achievementOrder,
    );
    expect(achievements[0].anchor).toBe("first-steps");
    expect(new Set(achievements.map((item) => item.anchor)).size).toBe(38);
  });

  it("links exact professions, quests, and bosses", () => {
    expect(findAchievement("MINING_MASTER").relationships).toContainEqual({
      kind: "profession",
      label: "Mining",
      href: "/professions/mining",
    });
    expect(findAchievement("PLANESWALKER").relationships).toContainEqual({
      kind: "quest",
      label: "Ascension",
      href: "/quests/40_ascension",
    });
    expect(findAchievement("COMPLETE_10_QUESTS").relationships).toContainEqual({
      kind: "quest",
      label: "Quests",
      href: "/quests",
    });
    expect(findAchievement("MAGIC_ITEM").relationships).toContainEqual(
      expect.objectContaining({
        kind: "item",
        href: "/items?items.quality=2",
      }),
    );
    expect(
      findAchievement("KILL_ANCIENT_CYCLOPS").relationships,
    ).toContainEqual({
      kind: "monster",
      label: "Ancient Cyclops",
      href: "/monsters/ancient_cyclops",
    });
  });

  it("names the five bosses Bane of Titans checks, without Scaleblight", () => {
    const achievement = findAchievement("KILL_WORLD_BOSSES");
    expect(achievement.relationships.map((item) => item.href).sort()).toEqual([
      "/monsters/ancient_cyclops",
      "/monsters/nyxarion",
      "/monsters/pyroth",
      "/monsters/spirit_of_the_forest",
      "/monsters/urzak_the_untamed",
    ]);
    expect(achievement.note).toContain("Scaleblight");
  });
});

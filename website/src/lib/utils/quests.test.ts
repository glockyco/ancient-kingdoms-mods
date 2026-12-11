import { describe, expect, test } from "vitest";
import {
  compareRecommendedLevels,
  formatRecommendedLevel,
  shareRewardsGivenToEveryClass,
} from "./quests";

describe("formatRecommendedLevel", () => {
  test.each([0, -1])("omits a veteran level of %i", (veteranLevel) => {
    expect(formatRecommendedLevel(50, veteranLevel)).toBe("50");
  });

  test("appends a positive veteran level", () => {
    expect(formatRecommendedLevel(50, 60)).toBe("50 (VT 60)");
  });
});

test("sorts by recommended level, then by recommended veteran level", () => {
  const first = { level_recommended: 45, veteran_level_recommended: 90 };
  const second = { level_recommended: 50, veteran_level_recommended: 20 };
  const third = { level_recommended: 50, veteran_level_recommended: 60 };

  expect([third, second, first].sort(compareRecommendedLevels)).toEqual([
    first,
    second,
    third,
  ]);
});

interface Reward {
  item: string;
  className: string | null;
}

const CLASSES = ["Bard", "Cleric", "Warrior"];
const share = (rewards: Reward[]) =>
  shareRewardsGivenToEveryClass(rewards, CLASSES, {
    key: (reward) => reward.item,
    className: (reward) => reward.className,
    shared: (reward) => ({ ...reward, className: null }),
  });
const forClasses = (item: string, classes: readonly string[]) =>
  classes.map((className) => ({ item, className }));

describe("shareRewardsGivenToEveryClass", () => {
  test("lists a reward every class receives once, as a shared reward", () => {
    expect(
      share([
        { item: "token_pack", className: null },
        ...forClasses("coin_pack", CLASSES),
      ]),
    ).toEqual([
      { item: "token_pack", className: null },
      { item: "coin_pack", className: null },
    ]);
  });

  test("keeps class rewards when one class receives something else", () => {
    const rewards = [
      ...forClasses("sword", ["Bard", "Warrior"]),
      { item: "staff", className: "Cleric" },
    ];
    expect(share(rewards)).toEqual(rewards);
  });
});

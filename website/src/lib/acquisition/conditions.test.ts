import { describe, expect, it } from "vitest";
import { skillLearningAtRank } from "./conditions";
import { professionAttempt } from "./rules";

describe("learning and quantities", () => {
  it("evaluates both curves at the described base rank and preserves zero costs", () => {
    expect(
      skillLearningAtRank(
        {
          maxRank: 5,
          levelRequirement: { base_value: 5, bonus_per_level: 3 },
          skillPointCost: { base_value: 1, bonus_per_level: 2 },
        },
        3,
      ),
    ).toEqual({ requiredLevel: 11, pointCost: 5 });
    expect(
      skillLearningAtRank(
        {
          maxRank: 1,
          levelRequirement: { base_value: 0, bonus_per_level: 0 },
          skillPointCost: { base_value: 0, bonus_per_level: 0 },
        },
        1,
      ),
    ).toEqual({ requiredLevel: 0, pointCost: 0 });
    expect(() =>
      skillLearningAtRank(
        {
          maxRank: 1,
          levelRequirement: { base_value: 0, bonus_per_level: 0 },
          skillPointCost: { base_value: 0, bonus_per_level: 0 },
        },
        2,
      ),
    ).toThrow();
    expect(() =>
      skillLearningAtRank(
        {
          maxRank: 0,
          levelRequirement: { base_value: 0, bonus_per_level: 0 },
          skillPointCost: { base_value: 0, bonus_per_level: 0 },
        },
        1,
      ),
    ).toThrow(RangeError);
  });
});

describe("profession attempt floors", () => {
  it.each(["alchemy", "herbalism"] as const)(
    "%s retains the ten-percent qualification boundary",
    (profession) => {
      expect(professionAttempt(profession, 4, 0.09, null).qualified).toBe(
        false,
      );
      expect(professionAttempt(profession, 4, 0.1, null).qualified).toBe(true);
    },
  );
  it("does not assume a missing tool", () => {
    expect(professionAttempt("fishing", 4, 0, null)).toEqual({
      raw: 0,
      qualified: false,
      displayed: 0,
    });
    expect(professionAttempt("fishing", 4, 0.4, 0)).toEqual({
      raw: 0.2,
      qualified: true,
      displayed: 0.2,
    });
  });
  it("qualifies cooking before treating a non-food result as certain", () => {
    expect(professionAttempt("cooking", 4, 0.1, null, false).displayed).toBe(1);
    expect(
      professionAttempt("cooking", 4, 0.1, null, true).displayed,
    ).toBeCloseTo(0.1);
    expect(professionAttempt("cooking", 4, 0.09, null, false).qualified).toBe(
      false,
    );
  });
});

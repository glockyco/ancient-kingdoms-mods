import { describe, expect, it } from "vitest";
import {
  minimumMiningSkill,
  isMineable,
  isMiningEffortless,
  miningSkillGainChancePercent,
  miningSkillGainRange,
  miningSuccessPercent,
  rawMiningSuccessChance,
} from "./mining";

describe("mining server rules", () => {
  it("finds the first accessible skill for each pickaxe and tier", () => {
    for (let tier = 0; tier < 5; tier++)
      for (let quality = 0; quality <= 5; quality++)
        for (const bonus of [0, 0.1]) {
          const skill = minimumMiningSkill(tier, quality, bonus);
          expect(skill).not.toBeNull();
          expect(isMineable(tier, quality, skill!, bonus)).toBe(true);
          if (skill)
            expect(isMineable(tier, quality, skill - 1, bonus)).toBe(false);
        }
  });
  // Source: server-scripts/Utils.cs:GetSuccessProbMining and GatherItem.cs:OnInteractServer.
  it("refuses attempts below 20% but permits one exactly at the floor", () => {
    expect(rawMiningSuccessChance(4, 3, 0)).toBeCloseTo(0.15);
    expect(isMineable(4, 3, 0)).toBe(false);
    expect(miningSuccessPercent(4, 3, 0)).toBe(0);
    expect(rawMiningSuccessChance(4, 4, 0)).toBeCloseTo(0.2);
    expect(isMineable(4, 4, 0)).toBe(true);
    expect(miningSuccessPercent(4, 4, 0)).toBeCloseTo(20);
    expect(rawMiningSuccessChance(0, 4, 100)).toBe(1);
  });

  // Source: server-scripts/GatherItem.cs:OnInteractServer — strict thresholds, quadratic chance, inverse success gain.
  it("uses strict effortless thresholds and inverse-success skill gain", () => {
    expect(isMiningEffortless(0, 25)).toBe(false);
    expect(isMiningEffortless(0, 25.01)).toBe(true);
    expect(isMiningEffortless(1, 50)).toBe(false);
    expect(isMiningEffortless(1, 50.01)).toBe(true);
    expect(isMiningEffortless(2, 75)).toBe(false);
    expect(isMiningEffortless(2, 75.01)).toBe(true);
    expect(miningSkillGainChancePercent(0)).toBe(95);
    expect(miningSkillGainChancePercent(50)).toBe(80);
    expect(miningSkillGainChancePercent(100)).toBe(0);
    expect(miningSkillGainRange(1, 1, 0)).toEqual({ min: 0.2, max: 0.6 });
    expect(miningSkillGainRange(4, 3, 0)).toBeNull();
    expect(miningSkillGainRange(0, 0, 26)).toBeNull();
    for (let tier = 0; tier <= 4; tier++) {
      expect(miningSkillGainRange(tier, 4, 100)).toBeNull();
    }
  });
});

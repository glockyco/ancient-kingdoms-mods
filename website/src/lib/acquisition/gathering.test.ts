import { expect, it } from "vitest";
import { chanceRange } from "./gathering";
import { professionAttempt } from "./rules";
import {
  gatheringLabel,
  gatheringPercent,
  minimumSkill,
  skillNeed,
} from "#lib/utils/gathering-odds.ts";

it("keeps unavailable fishing endpoints distinct from zero and sorts reversed ranges", () => {
  expect(chanceRange(null, 0.2)).toEqual({ min: null, max: null });
  expect(chanceRange(0, null)).toEqual({ min: null, max: null });
  expect(chanceRange(0.2, 0)).toEqual({ min: 0, max: 0.2 });
  expect(gatheringLabel({ kind: "fishing", min: null, max: null })).toBe(
    "Unknown per cast",
  );
});
it("keeps skill needs, zero rewards and guaranteed yields distinct", () => {
  expect(
    gatheringLabel({
      kind: "mining",
      minimumSkill: 40,
      attempt: 0,
      reward: 0.01,
    }),
  ).toBe("Needs 40% Mining with a Common pickaxe. 1.0% on success.");
  expect(
    gatheringLabel({
      kind: "herbalism",
      minimumSkill: 0,
      attempt: 0,
      reward: 0,
    }),
  ).toBe("0.0% per attempt (0% Herbalism). 0.0% on success.");
  expect(gatheringLabel({ kind: "fixed", attempt: 1, questOnly: true })).toBe(
    "100.0% per attempt, only during its quest",
  );
  expect(gatheringPercent(null)).toBe("Unknown");
  expect(gatheringPercent(0.99999)).toBe("over 99.9%");
  expect(gatheringPercent(1)).toBe("100.0%");
  expect(gatheringPercent(0.00001)).toBe("under 0.1%");
});
it("names the first skill at which each gathering attempt is accepted", () => {
  for (const skill of ["mining", "herbalism", "fishing"] as const)
    for (let tier = 0; tier < 5; tier++)
      for (let quality = 0; quality < 5; quality++) {
        const need = minimumSkill(skill, tier, quality);
        const accepted = (percent: number) =>
          professionAttempt(skill, tier, percent / 100, quality).qualified;
        expect(accepted(need)).toBe(true);
        if (need) expect(accepted(need - 1)).toBe(false);
      }
  expect(skillNeed("mining", minimumSkill("mining", 4, 1), 1)).toBe(
    "Needs 30% Mining with an Uncommon pickaxe",
  );
  expect(skillNeed("herbalism", minimumSkill("herbalism", 4))).toBe(
    "Needs 10% Herbalism",
  );
});

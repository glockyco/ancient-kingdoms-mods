import { expect, it } from "vitest";
import { chanceRange } from "./gathering";
import { gatheringLabel, gatheringPercent } from "#lib/utils/gathering-odds.ts";

it("keeps unavailable fishing endpoints distinct from zero and sorts reversed ranges", () => {
  expect(chanceRange(null, 0.2)).toEqual({ min: null, max: null });
  expect(chanceRange(0, null)).toEqual({ min: null, max: null });
  expect(chanceRange(0.2, 0)).toEqual({ min: 0, max: 0.2 });
  expect(gatheringLabel({ kind: "fishing", min: null, max: null })).toBe(
    "Unknown per cast",
  );
});
it("keeps impossible attempts, zero rewards and guaranteed yields distinct", () => {
  expect(
    gatheringLabel({
      kind: "mining",
      qualified: false,
      attempt: 0,
      reward: 0.01,
    }),
  ).toBe("Cannot attempt (0% Mining, Common pickaxe). 1.0% on success.");
  expect(
    gatheringLabel({
      kind: "herbalism",
      qualified: true,
      attempt: 0,
      reward: 0,
    }),
  ).toContain("0.0% on success");
  expect(gatheringPercent(null)).toBe("Unknown");
  expect(gatheringPercent(0.99999)).toBe("over 99.9%");
  expect(gatheringPercent(1)).toBe("100.0%");
  expect(gatheringPercent(0.00001)).toBe("under 0.1%");
});

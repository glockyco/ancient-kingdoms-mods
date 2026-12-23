import { describe, expect, it } from "vitest";
import { slayerMastery, slayerReduction } from "./slayer";

describe("slayerMastery", () => {
  it("adds 1% Slayer mastery per capped target and 0.02% per other kill", () => {
    expect(slayerMastery(30, 120).total).toBeCloseTo(0.324, 6);
  });

  it("stops at 100% once the targets would exceed it", () => {
    expect(slayerMastery(100, 0).total).toBeCloseTo(1, 6);
    expect(slayerMastery(120, 400).total).toBe(1);
  });
});

it("keeps the threshold and fractional mastery consistent with the estimated counts", () => {
  for (const [targets, other, expected] of [
    [9, 49, 0],
    [10, 0, 0.01],
    [0, 500, 0.01],
    [30, 120, 0.0324],
    [100, 1, 0.1],
  ]) {
    expect(
      slayerReduction(slayerMastery(targets, other).total * 100),
    ).toBeCloseTo(expected, 7);
  }
});

import { expect, it } from "vitest";
import { recipePlan, batchesNeeded, validCount } from "./quantities";
it("rounds each end of a base yield range up to full batches", () => {
  expect(batchesNeeded(5, 1, 2)).toEqual({ fewest: 3, most: 5 });
  expect(batchesNeeded(101, 100, 100)).toEqual({ fewest: 2, most: 2 });
  expect(batchesNeeded(2, 0, 1)).toBeNull();
  expect(batchesNeeded(2, 2, 1)).toBeNull();
});
it("accepts empty inventory but rejects invalid targets", () => {
  expect(validCount(0, 0)).toBe(true);
  for (const n of [undefined, 0, -1, 1.2, Infinity, 1000000])
    expect(validCount(n)).toBe(false);
});

it("separates fixed packs, upgrades and materials lost on failure", () => {
  expect(recipePlan(101, 100, false, 0)?.produced).toBe(200);
  expect(recipePlan(101, 100, true, 0)?.required("arrow", 100)).toBe(101);
  expect(recipePlan(101, 100, true, 0)?.required("void_squid", 1)).toBe(2);
  expect(recipePlan(999, 100, true, 0)?.required("iron_ore", 1)).toBe(10);
  expect(recipePlan(1000, 100, true, 0)).toBeNull();
  expect(recipePlan(20, 1, false, 2)?.required("bellflower", 2)).toBe(44);
});

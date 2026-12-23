import { expect, it } from "vitest";
import { batchesNeeded, validCount } from "./quantities";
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

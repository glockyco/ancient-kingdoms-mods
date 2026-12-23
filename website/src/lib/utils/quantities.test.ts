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
  expect(recipePlan(101, 100, false)?.produced).toBe(200);
  expect(recipePlan(101, 100, true)?.required("arrow", 100)).toBe(101);
  expect(recipePlan(101, 100, true)?.required("void_squid", 1)).toBe(2);
  expect(recipePlan(999, 100, true)?.required("iron_ore", 1)).toBe(10);
  expect(recipePlan(1000, 100, true)).toBeNull();
});
it("budgets whole attempts after rounding batches, without rounding average losses", () => {
  const plan = recipePlan(19, 1, false, 40);
  expect(plan?.averageFailures).toBe(28.5);
  expect(plan?.attempts).toBe(48);
  expect(plan?.required("bellflower", 2)).toBe(96);
  expect(recipePlan(3, 2, false, 10.5)?.attempts).toBe(20);
  expect(recipePlan(29, 1, false, 29)?.attempts).toBe(100);
  expect(recipePlan(1, 1, false, 0)).toBeNull();
  expect(recipePlan(1, 1, false, 100, true)?.attempts).toBe(1);
});
it("uses the first whole attempt reaching 90% at fixed skill", () => {
  expect(recipePlan(1, 1, false, 90, true)?.attempts).toBe(1);
  expect(recipePlan(1, 1, false, 10, true)?.attempts).toBe(22);
  expect(recipePlan(2, 1, false, 50, true)?.attempts).toBe(7);
  expect(recipePlan(999999, 1, false, 10, true)?.attempts).toBeGreaterThan(
    9999990,
  );
});

it("matches independent binomial counts for both budgets", () => {
  for (const rate of [10, 40, 52.5, 90, 99.75]) {
    const p = rate / 100;
    for (const goal of [1, 2, 19, 100]) {
      const counts = Array<number>(goal + 1).fill(0);
      counts[0] = 1;
      const average = recipePlan(goal, 1, false, rate)!;
      const safe = recipePlan(goal, 1, false, rate, true)!;
      for (let i = 1; i <= Math.max(average.attempts, safe.attempts); i++) {
        if (i === safe.attempts) expect(counts[goal]).toBeLessThan(0.9);
        for (let j = goal; j >= 1; j--)
          counts[j] = counts[j] * (j === goal ? 1 : 1 - p) + counts[j - 1] * p;
        counts[0] *= 1 - p;
        if (i === average.attempts)
          expect(average.completion).toBeCloseTo(counts[goal], 10);
        if (i === safe.attempts) {
          expect(safe.completion).toBeCloseTo(counts[goal], 10);
          expect(counts[goal]).toBeGreaterThanOrEqual(0.9 - 1e-12);
        }
      }
    }
  }
});

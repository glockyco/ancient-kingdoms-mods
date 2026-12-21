import { expect, test } from "vitest";
import { calculateTooltipPosition } from "./tooltip.ts";

test("the tooltip follows the pointer, flips near edges and stays inside a resized viewport", () => {
  expect(calculateTooltipPosition(20, 30, 200, 80, 390, 844)).toEqual({
    left: 32,
    top: 42,
  });
  expect(calculateTooltipPosition(380, 830, 200, 80, 390, 844)).toEqual({
    left: 168,
    top: 738,
  });
  expect(calculateTooltipPosition(1437, 896, 304, 136, 320, 844)).toEqual({
    left: 8,
    top: 700,
  });
});

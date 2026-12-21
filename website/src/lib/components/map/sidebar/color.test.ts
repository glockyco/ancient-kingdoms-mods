import { expect, it } from "vitest";
import { rgbToColor } from "./color.ts";

it("preserves registry colors and converts byte alpha to CSS alpha", () => {
  expect(rgbToColor([34, 197, 94])).toBe("rgb(34, 197, 94)");
  expect(rgbToColor([34, 197, 94, 0])).toBe("rgba(34, 197, 94, 0)");
  expect(rgbToColor([34, 197, 94, 102])).toBe("rgba(34, 197, 94, 0.4)");
  expect(rgbToColor([34, 197, 94, 255])).toBe("rgba(34, 197, 94, 1)");
});

import { expect, it } from "vitest";
import { CLASS_CONFIG, DEFAULT_CLASS_CONFIG } from "./classes.ts";

it.each([...Object.values(CLASS_CONFIG), DEFAULT_CLASS_CONFIG])(
  "$name pill has at least 4.5:1 contrast for normal text",
  ({ color, pillText }) => {
    // Relative luminance of the opaque sRGB background.
    expect(color).toMatch(/^#[a-f0-9]{6}$/i);
    const [r, g, b] = [1, 3, 5].map((offset) => {
      const c = parseInt(color.slice(offset, offset + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const ratio =
      pillText === "black"
        ? (luminance + 0.05) / 0.05
        : 1.05 / (luminance + 0.05);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  },
);

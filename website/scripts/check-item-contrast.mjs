import assert from "node:assert/strict";

// Let the browser resolve theme variables and convert OKLCH into sRGB.
// Exercise all tiers even when the current equipment page lacks one.
export async function checkItemContrast(page) {
  const checks = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const style = getComputedStyle(document.documentElement);
    function luminance(color) {
      if (!color || !CSS.supports("color", color))
        throw Error("Invalid quality color " + color);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b] = Array.from(
        context.getImageData(0, 0, 1, 1).data,
        (value) => {
          const c = value / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        },
      );
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    function ratio(a, b) {
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    }
    const read = (name) => luminance(style.getPropertyValue("--" + name));
    const results = [];
    for (const tier of [
      "common",
      "uncommon",
      "magic",
      "epic",
      "legendary",
      "mythic",
    ]) {
      results.push([tier, "badge", ratio(read("quality-" + tier), 1)]);
      for (const surface of [
        "background",
        "card",
        "popover",
        "muted",
        "accent",
      ]) {
        results.push([
          tier,
          surface,
          ratio(read("quality-text-" + tier), read(surface)),
        ]);
      }
    }
    return results;
  });
  for (const [tier, surface, ratio] of checks)
    assert(ratio >= 4.5, `${tier} on ${surface} measured ${ratio}:1`);
}

import Database from "better-sqlite3";
import { expect, test } from "vitest";
import { DB_SOURCE_PATH } from "#lib/constants/constants.ts";
import { parseItemTooltip } from "./itemTooltip";

function luminance(hex: string) {
  expect(hex).toMatch(/^#[0-9a-f]{6}$/i);
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test("every exported tooltip text color is readable on the shared dark surface", () => {
  const db = new Database(DB_SOURCE_PATH, { readonly: true });
  try {
    const inks = new Set<string>();
    for (const { html } of db
      .prepare<[], { html: string }>(
        "SELECT tooltip_html AS html FROM items WHERE tooltip_html IS NOT NULL",
      )
      .iterate()) {
      for (const [, ink] of parseItemTooltip(html).tooltipHtml.matchAll(
        /style="color:\s*([^";]+)/gi,
      ))
        inks.add(ink.toLowerCase());
    }
    expect(inks.size).toBeGreaterThan(0);
    for (const ink of inks)
      expect(
        (luminance(ink) + 0.05) / (luminance("#141923") + 0.05),
        ink,
      ).toBeGreaterThanOrEqual(4.5);
  } finally {
    db.close();
  }
});

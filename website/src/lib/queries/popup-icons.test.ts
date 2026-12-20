import { expect, test, vi } from "vitest";
import { query } from "#lib/db.ts";
import { loadMapItemIconPaths } from "./popup";

vi.mock("#lib/db.ts", () => ({ query: vi.fn() }));

test("an unavailable icon lookup can retry and a known missing icon stays cached", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    vi.mocked(query)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce([
        { id: "ore", public_path: null },
        { id: "sword", public_path: "/images/sword.webp" },
      ]);
    const ids = ["ore", "sword"];
    expect(await loadMapItemIconPaths(ids)).toBeNull();
    expect(warn).toHaveBeenCalledOnce();
    const expected = { ore: null, sword: "/images/sword.webp" };
    expect(await loadMapItemIconPaths(ids)).toEqual(expected);
    expect(await loadMapItemIconPaths(ids)).toEqual(expected);
    expect(query).toHaveBeenCalledTimes(2);
  } finally {
    warn.mockRestore();
  }
});

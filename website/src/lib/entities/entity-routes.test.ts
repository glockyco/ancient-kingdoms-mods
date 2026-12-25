import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { entityRegistry, searchableEntities } from "./registry";
import manifest from "./entity-manifest.json";

// A directory alone does not establish a navigable detail page.
const ROUTES = resolve(import.meta.dirname, "..", "..", "routes");

describe("entity manifest routes", () => {
  test("declares at least one entity family", () => {
    expect(manifest.length).toBeGreaterThan(0);
  });

  test.each(manifest.filter((entry) => entry.overviewHref))(
    "$id overview route exists",
    ({ overviewHref }) => {
      expect(
        existsSync(resolve(ROUTES, `.${overviewHref}`, "+page.svelte")),
        overviewHref,
      ).toBe(true);
    },
  );

  test.each(manifest.filter((entry) => entry.detailPrefix))(
    "$id has a reachable detail destination",
    (entry) => {
      const prefix = entry.detailPrefix!;
      const def = entityRegistry[entry.id];
      if (prefix === "/map") {
        const url = new URL(def.detailHref("a+b & c"), "https://example.test");
        expect(url.pathname).toBe("/map");
        expect(Object.fromEntries(url.searchParams)).toEqual({
          entity: "a+b & c",
          etype: entry.id,
        });
        expect(entry.sitemap).toBe(false);
        return;
      }
      const slug = entry.id === "profession" ? "fishing" : "[id]";
      const destination = resolve(ROUTES, "." + prefix, slug, "+page.svelte");
      expect(existsSync(destination), destination).toBe(true);
      expect(def.detailHref("fishing")).toBe(prefix + "/fishing");
    },
  );

  test("achievements use fragment links on the list", () => {
    expect(entityRegistry.achievement.detailHref("Restored_Altar")).toBe(
      "/achievements#restored-altar",
    );
    expect(searchableEntities).toContain("achievement");
    expect(manifest.find((entry) => entry.id === "achievement")?.sitemap).toBe(
      false,
    );
  });
  test("altar pages are searchable and have sitemap entries", () => {
    expect(searchableEntities).toContain("altar");
    expect(manifest.find((entry) => entry.id === "altar")).toMatchObject({
      table: "altars",
      overviewHref: "/altars",
      sitemap: true,
    });
  });
});

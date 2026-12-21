import { resolve } from "node:path";
import { expect, test } from "vitest";
import { build } from "vite";

// Bundle the browser entry with its transitive imports. Only SvelteKit's
// virtual modules and the two generated asset URLs are external. CI runs
// without game data. Keep database-assets.ts itself in the import graph.
function bundle(extraImport) {
  const entry = "virtual:browser-query";
  return build({
    configFile: false,
    publicDir: false,
    logLevel: "silent",
    resolve: { alias: { "#lib": resolve("src/lib") } },
    build: {
      write: false,
      minify: false,
      rolldownOptions: {
        input: entry,
        external: [
          /^\$app\//,
          "../../data/compendium.db.gz?url",
          "../../data/search-index.json.gz?url",
        ],
      },
    },
    plugins: [
      {
        name: "browser-query-boundary",
        enforce: "pre",
        resolveId(source, importer) {
          if (source === entry) return "\0" + entry;
          if (
            /^(?:better-sqlite3(?:\/|$)|node:sqlite$)/.test(source) ||
            /(?:^|\/)server\/|\.server(?:\.[cm]?[jt]s)?(?:\?|$)/.test(source)
          ) {
            this.error(
              "Server import in browser query: " + source + " from " + importer,
            );
          }
        },
        load(id) {
          if (id === "\0" + entry)
            return extraImport
              ? "import " + JSON.stringify(extraImport) + ";"
              : 'export * from "#lib/queries/popup.ts"; export * from "#lib/queries/altars.ts";';
        },
      },
    ],
  });
}
test("map and altar queries bundle with browser dependencies", async () => {
  await bundle();
});
test.each([
  "better-sqlite3",
  "node:sqlite",
  "#lib/db.server.ts",
  "#lib/server/acquisition.ts",
  "#lib/queries/achievements.server.ts",
])("rejects browser imports of %s", async (source) => {
  await expect(bundle(source)).rejects.toThrow(
    "Server import in browser query:",
  );
});

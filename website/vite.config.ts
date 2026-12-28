import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import adapter from "@sveltejs/adapter-cloudflare";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vitest/config";

// SvelteKit writes the version into a chunk that every page preloads. Its
// default, the build time, renamed that chunk on every build and so rewrote
// every prerendered page, which each deploy then uploaded again. A hash of
// what the client code and the service worker's tile cache are built from
// changes only when they do. The database and the search index count too,
// because their content is in the file names that the client code requests. An
// open tab reloads only when the version changed, so a deploy that replaced
// those files under the same version would leave it asking for removed ones.
const VERSION_INPUTS = [
  "src",
  "data/compendium.db.gz",
  "data/search-index.json.gz",
  "static/tiles",
  "cloudflare.config.ts",
  "vite.config.ts",
  "package.json",
  "../pnpm-lock.yaml",
];

function files(path: string): string[] {
  try {
    return readdirSync(path, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name))
      .flatMap((entry) =>
        entry.isDirectory()
          ? files(join(path, entry.name))
          : [join(path, entry.name)],
      );
  } catch (error) {
    if (!(error instanceof Error) || !("code" in error)) throw error;
    if (error.code === "ENOTDIR") return [path];

    // The tiles are generated, so a checkout without them hashes the rest.
    if (error.code === "ENOENT") return [];

    throw error;
  }
}

function inputsVersion() {
  const root = import.meta.dirname;
  const hash = createHash("sha256");

  for (const input of VERSION_INPUTS) {
    for (const file of files(join(root, input))) {
      hash.update(relative(root, file)).update("\0");
      hash.update(readFileSync(file)).update("\0");
    }
  }

  return hash.digest("hex").slice(0, 16);
}

export default defineConfig(({ command, isPreview }) => ({
  plugins: [
    tailwindcss(),
    sveltekit({
      preprocess: vitePreprocess(),
      // Cloudflare serves prerendered pages as static assets without running
      // the Worker. Only routes that opt out of prerendering need the runtime.
      // `vite dev` runs without the adapter, because its Cloudflare runtime
      // cannot load the native database that every other page reads.
      adapter: command === "build" || isPreview ? adapter({}) : undefined,
      version: { name: inputsVersion() },
      prerender: {
        // A list that fits on one page has no numbered pages to prerender. The
        // list and its numbered pages count pages with one helper, so no page
        // links to a numbered route that this lets through.
        handleUnseenRoutes: ({ routes, message }) => {
          if (
            !routes.every((route) => /^\/[a-z-]+\/page\/\[page\]$/.test(route))
          ) {
            throw new Error(message);
          }
        },
      },
    }),
  ],
  environments: {
    ssr: {
      build: {
        // The Node prerender process reads the native database. These routes
        // are absent from the deployed Worker manifest.
        rolldownOptions: { external: ["better-sqlite3"] },
      },
    },
  },
  server: {
    // "localhost" binds [::1] on macOS, where it coexists with another server on
    // 127.0.0.1 and the port fallback never triggers. Bind IPv4 explicitly.
    host: "127.0.0.1",
    fs: {
      allow: [resolve(import.meta.dirname, "data")],
    },
  },
  test: {
    include: ["*.test.ts", "src/**/*.test.ts", "scripts/**/*.test.mjs"],
    // Database tests take up to two seconds on an idle machine and several times
    // that on a busy one. The limit only has to stop a test that hangs.
    testTimeout: 30_000,
  },
}));

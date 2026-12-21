import assert from "node:assert/strict";
/** Inspect the actual output, including files ignored by version control. */
export function checkPublicFiles(paths) {
  const metadata = paths.filter((path) =>
    /(?:^|[\\/])(?:\.DS_Store|\._[^/\\]+|Thumbs\.db)$/iu.test(path),
  );
  assert.deepEqual(
    metadata,
    [],
    `Local desktop metadata in public assets: ${metadata.join(", ")}. Move it outside static before rebuilding.`,
  );
  const databases = paths.filter((path) => /\.(?:db|sqlite3?)$/iu.test(path));
  assert.deepEqual(
    databases,
    [],
    `Database files among the built assets: ${databases.join(", ")}. Keep databases in website/data.`,
  );
}

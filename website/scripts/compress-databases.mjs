#!/usr/bin/env node
/**
 * Compress the database and the search index for delivery to the browser. The
 * browser gets a smaller copy of the database, and the build keeps reading the
 * complete one.
 *
 * Cloudflare does not compress these files on the fly. It picks compressible
 * responses by content type, and a SQLite file has no compressible type.
 * HTTP range requests are not an option here, because the Cloudflare asset
 * layer answers a Range header with the complete body.
 *
 * The `.gz` files are imported by src/lib/database-assets.ts through Vite, which
 * gives them a content-hashed name under /_app/immutable/. That is what makes
 * them safe to cache forever, and what makes a rebuilt database invalidate
 * itself. The client inflates the bytes with DecompressionStream.
 *
 * Output must stay byte-stable for identical input, otherwise every build
 * changes the content hash and forces every visitor to download again.
 * zlib writes a zero timestamp, so gzip output depends only on the input.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import Database from "better-sqlite3";
import { trimForBrowser } from "./browser-database.mjs";

const data = resolve(import.meta.dirname, "../data");

function compress(name, original, content) {
  const compressed = gzipSync(content, { level: 9 });
  writeFileSync(resolve(data, `${name}.gz`), compressed);
  const megabytes = (bytes) => `${(bytes.length / 1e6).toFixed(2)} MB`;
  console.log(
    `${name}: ${megabytes(original)}, ${megabytes(content)} in the browser, ${megabytes(compressed)} to download`,
  );
}

const database = readFileSync(resolve(data, "compendium.db"));
const db = new Database(database);
if (
  db
    .prepare("SELECT 1 FROM pragma_table_info('items') WHERE name='comments'")
    .get()
)
  throw new Error(
    "The database still contains private item comments. Rebuild with uv run compendium build before publishing.",
  );
trimForBrowser(db);
compress("compendium.db", database, db.serialize());
db.close();

const index = readFileSync(resolve(data, "search-index.json"));
compress("search-index.json", index, index);

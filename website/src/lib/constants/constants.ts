/**
 * The respawn_dungeon_id that marks a Renewal Sage for the World Bosses. It is
 * not a real zone. The game removed that renewal in v0.9.13.0, so no NPC in the
 * current data has it.
 * Source: server-scripts/Npc.cs:InteractNpc — 100 keeps the listed price instead of the merchant discount.
 */
export const WORLD_BOSS_DUNGEON_ID = 100;

/**
 * Build-time path to the compendium database, relative to the website root.
 *
 * The database lives outside static/ on purpose. Anything in static/ is
 * published verbatim at a stable, unhashed URL, which cannot carry an
 * immutable cache header. Prerendering and the other build scripts read this
 * file from disk; the browser gets a gzipped, content-hashed copy emitted by
 * the Vite asset graph (see src/lib/database-assets.ts).
 */
export const DB_SOURCE_PATH = "data/compendium.db";

import { readFileSync } from "node:fs";
import { resolve as resolvePath } from "node:path";

export interface ModRelease {
  version: string;
  date: string;
  changes: string[];
}

interface PublishedMod {
  id: string;
  version: string;
  downloadPath: string;
  sizeBytes: number;
  releases?: ModRelease[];
}

interface DownloadManifest {
  mods: PublishedMod[];
}

/**
 * An entry of the mod list. build-tool publish-mods writes the list from the DLLs it publishes, the
 * registry's releases and loader/release.json, before every dev server and build, so the pages name
 * the files the downloads hold.
 */
function published(id: string): PublishedMod {
  const manifest = JSON.parse(
    readFileSync(resolvePath("static/mods/manifest.json"), "utf8"),
  ) as DownloadManifest;
  const mod = manifest.mods.find((entry) => entry.id === id);
  if (!mod) {
    throw new Error(`static/mods/manifest.json lists no ${id} download.`);
  }
  return mod;
}

/** Pocket Compendium's entry, so the pages name its version and the changes the mod itself shows. */
export function pocketCompendium(): Required<
  Omit<PublishedMod, "downloadPath" | "sizeBytes">
> {
  const mod = published("pocket-compendium");
  return { id: mod.id, version: mod.version, releases: mod.releases ?? [] };
}

/**
 * The fixed MelonLoader zip's address, the same release asset the update code installs, and its size.
 * It is a GitHub release asset, because the zip is too large for the site's own files.
 */
export function melonLoaderZip(): { url: string; sizeBytes: number } {
  const zip = published("melonloader");
  return { url: zip.downloadPath, sizeBytes: zip.sizeBytes };
}

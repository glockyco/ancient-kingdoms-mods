import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout } from "node:timers/promises";
import { getWorkerAssetsDir } from "@cloudflare/build-output-utils";
import { digest, verifyModSignature } from "./verify-mod-signature.mjs";

const site = "https://ancient-kingdoms.compendiums.org";
const pages = ["/", "/map", "/items/iron_ore", "/mods/install"];

async function get(path) {
  const response = await fetch(site + path, {
    headers: { "Cache-Control": "no-cache" },
  });
  if (!response.ok) throw new Error(`${path} answers ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

/**
 * Checks what a visitor and a player's updater get from the live site: the version of the last
 * build, its mod list and signature, the mod downloads and one page of each kind.
 */
async function check(root, version) {
  // A hash of the site's code and data, so an upload that left the old site online fails here.
  if (!(await get("/_app/version.json")).equals(version))
    throw new Error("The live site is not the last build");
  const list = await get("/mods/manifest.json");
  if (!list.equals(readFileSync(join(root, "mod-list/manifest.json"))))
    throw new Error("The live mod list is not the one of this commit");
  verifyModSignature(
    list,
    await get("/mods/manifest.json.sig"),
    readFileSync(join(root, "../mods/Shared/Updates/release-key.txt")),
  );
  for (const mod of JSON.parse(list).mods) {
    // deploy.mjs compares the loader's zip on GitHub before the build.
    if (mod.id === "melonloader") continue;
    if (digest(await get(mod.downloadPath)) !== mod.sha256)
      throw new Error("The live download differs from the list for " + mod.id);
  }
  // An updater that gets an old list or signature refuses the update.
  for (const path of ["/mods/manifest.json", "/mods/manifest.json.sig"]) {
    const { headers } = await fetch(site + path, { method: "HEAD" });
    if (!headers.get("cache-control")?.includes("no-cache"))
      throw new Error(`${path} can be cached`);
  }
  for (const page of pages) await get(page);
  // Pocket Compendium's button opens this address too, and a lost secret breaks it.
  const contact = await fetch(site + "/contact", { redirect: "manual" });
  if (!contact.headers.get("location")?.startsWith("https://discord.com/"))
    throw new Error(`/contact answers ${contact.status} without Discord`);
}

/** A new version can take a minute to reach every location, so a failed check repeats. */
export async function verifyLive(root, version, attempts = 12) {
  for (let attempt = 1; ; attempt++) {
    try {
      await check(root, version);
      console.log("The live site serves this build");
      return;
    } catch (error) {
      if (attempt === attempts)
        throw new Error(
          "The live site failed its check. CONTRIBUTING.md names the command that lists earlier versions.",
          { cause: error },
        );
      console.log(`${error.message}. Checking again in 10 seconds.`);
      await setTimeout(10_000);
    }
  }
}

if (import.meta.filename === process.argv[1]) {
  const root = resolve(import.meta.dirname, "..");
  const version = join(getWorkerAssetsDir(root), "_app/version.json");
  await verifyLive(root, readFileSync(version), 1);
}

/**
 * Publishes the newest commit of main and checks the live site.
 *
 *   node scripts/deploy.mjs            GitHub builds and uploads the site, in deploy.yml
 *   node scripts/deploy.mjs --demo     the same for the demo Worker, without the check of the live site
 *   node scripts/deploy.mjs --direct   builds and uploads here, for a day on which GitHub doesn't work
 */
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { getWorkerAssetsDir } from "@cloudflare/build-output-utils";
import { isPublished } from "./published-data.mjs";
import { verifyLive } from "./verify-live.mjs";
import { verifyBuiltMods } from "./verify-mod-signature.mjs";

const root = resolve(import.meta.dirname, "..");
const [flag, ...others] = process.argv.slice(2);
assert(
  !others.length && [undefined, "--demo", "--direct"].includes(flag),
  "Usage: deploy.mjs [--demo | --direct]",
);
const run = (command, args) =>
  execFileSync(command, args, { cwd: root, stdio: "inherit" });
const read = (command, args) =>
  execFileSync(command, args, { cwd: root, encoding: "utf8" }).trim();

assert.equal(
  read("git", ["status", "--porcelain"]),
  "",
  "Commit or set aside local changes before deploying",
);
run("git", ["fetch", "--quiet", "origin", "main"]);
const commit = read("git", ["rev-parse", "HEAD"]);
assert.equal(
  commit,
  read("git", ["rev-parse", "origin/main"]),
  "Check out the newest commit of main on GitHub before deploying",
);
const loader = JSON.parse(
  readFileSync(join(root, "../loader/release.json"), "utf8"),
);
const [tag, file] = loader.url.split("/").slice(-2);
assert.equal(
  read("gh", [
    "release",
    "view",
    tag,
    "--json",
    "assets",
    "--jq",
    `.assets[] | select(.name == "${file}") | .digest`,
  ]),
  "sha256:" + loader.sha256,
  `The GitHub release ${tag} does not hold the zip in loader/release.json`,
);
const database = join(root, "data/compendium.db");
const hasData = isPublished();

const version = await (flag === "--direct"
  ? deployFromHere()
  : deployOnGitHub());
if (flag !== "--demo") {
  await verifyLive(root, version);
  // `compendium changes` compares the next build with what is live now.
  if (hasData) copyFileSync(database, join(root, "data/published.db"));
}

/** Returns the version file of the build that GitHub uploaded. */
async function deployOnGitHub() {
  const started = read("gh", [
    ...["workflow", "run", "deploy.yml", "--ref", "main"],
    ...["-f", `commit=${commit}`],
    ...["-f", `mode=${flag === "--demo" ? "demo" : "production"}`],
  ]);
  const [address, id] = /https:\S+\/actions\/runs\/(\d+)/.exec(started) ?? [];
  assert(id, `GitHub did not start the deployment: ${started}`);
  console.log(`GitHub builds and uploads the site: ${address}`);
  // Waiting must not block this process, or it keeps connections that the other side has closed meanwhile.
  const waiting = spawn(
    "gh",
    ["run", "watch", id, "--exit-status", "--compact", "--interval", "20"],
    { cwd: root, stdio: "inherit" },
  );
  const [code] = await once(waiting, "exit");
  assert.equal(code, 0, `The deployment failed: ${address}`);
  const folder = mkdtempSync(join(tmpdir(), "site-"));
  try {
    run("gh", ["run", "download", id, "--name", "version", "--dir", folder]);
    return readFileSync(join(folder, "version.json"));
  } finally {
    rmSync(folder, { recursive: true });
  }
}

/** Returns the version file of the build that this computer uploaded. */
function deployFromHere() {
  assert(
    hasData,
    "The data here is not the data that published-data.json names",
  );
  run("pnpm", ["run", "prebuild"]);
  run("pnpm", ["test"]);
  run(process.execPath, ["scripts/build.mjs"]);
  verifyBuiltMods(root, getWorkerAssetsDir(root));
  run(process.execPath, ["scripts/smoke-test.mjs"]);
  run("cf", ["deploy", "--prebuilt"]);
  for (const name of ["sitemap.xml", "sitemap-manifest.json"])
    run("gh", [
      ...["release", "upload", "live-site", "--clobber"],
      join(getWorkerAssetsDir(root), name),
    ]);
  return readFileSync(join(getWorkerAssetsDir(root), "_app/version.json"));
}

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { getWorkerAssetsDir } from "@cloudflare/build-output-utils";
import { chromium } from "playwright";
import { uploadFromGitHub } from "./upload-site.mjs";
import { verifyLive } from "./verify-live.mjs";
import { verifyBuiltMods } from "./verify-mod-signature.mjs";

const root = resolve(import.meta.dirname, "..");
const { UPDATE_SIGNING_KEY, ...env } = process.env;
const run = (command, args, environment = env) =>
  execFileSync(command, args, {
    cwd: root,
    env: environment,
    stdio: "inherit",
  });
const read = (command, args) =>
  execFileSync(command, args, { cwd: root, encoding: "utf8" }).trim();

// Everything a deploy needs, checked before the build, which takes minutes.
assert(UPDATE_SIGNING_KEY, "Set UPDATE_SIGNING_KEY to the signing key's file");
assert.equal(
  read("git", ["status", "--porcelain"]),
  "",
  "Commit or set aside local changes before deploying",
);
const commit = read("git", ["rev-parse", "HEAD"]);
const github = (path, query) =>
  read("gh", ["api", `repos/{owner}/{repo}/${path}`, "--jq", query]);
const passed = (sha) =>
  github(
    `commits/${sha}/check-runs?check_name=CI%20Success`,
    ".check_runs[0].conclusion",
  ) === "success";
// A pull request that GitHub merges by rebase gets a new commit id. When its files are exactly those the
// pull request's checks ran on, a second run on main can't find anything new.
const passedAsPullRequest = () => {
  const head = github(`commits/${commit}/pulls`, '.[0].head.sha // ""');
  return (
    head !== "" &&
    github(`git/commits/${head}`, ".tree.sha") ===
      read("git", ["rev-parse", "HEAD^{tree}"]) &&
    passed(head)
  );
};
run("git", ["fetch", "--quiet", "origin", "main"]);
// An older commit of main may go live, so that a merged dependency update doesn't block a release.
assert.equal(
  read("git", ["rev-list", "--count", "origin/main..HEAD"]),
  "0",
  "Merge this commit into main on GitHub before deploying",
);
assert(
  passed(commit) || passedAsPullRequest(),
  `"CI Success" has not passed for ${commit}`,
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
await (await chromium.launch()).close();
// The database is built separately and Git ignores it, so nothing else ties it to this commit.
run("pnpm", ["-w", "run", "check:database"]);
// What a patch or an edited rule removed or changed has to be explained before it goes live.
run("pnpm", ["-w", "run", "check:changes"]);
run("pnpm", ["-w", "run", "check:redactions"]);
// CI has no decompiled game code, so only these tie the site's rules and races to the game.
run("pnpm", ["-w", "run", "check:citations"]);
run("pnpm", ["-w", "run", "check:classes"]);

// Builds and signs the mod downloads, so only this step gets the key.
run("pnpm", ["run", "prebuild"], process.env);
run("pnpm", ["test"]);
// The build entry itself, because pnpm would run prebuild again without the key.
run(process.execPath, ["scripts/build.mjs"]);
run("pnpm", ["-w", "run", "verify:redactions"]);
verifyBuiltMods(root, getWorkerAssetsDir(root));
run(process.execPath, ["scripts/smoke-test.mjs"]);
// The direct upload is for a day on which GitHub's runners don't work.
if (process.argv.includes("--direct")) run("cf", ["deploy", "--prebuilt"]);
else uploadFromGitHub(root);
await verifyLive(root);
// `compendium changes` compares the next build with what is live now.
copyFileSync(join(root, "data/compendium.db"), join(root, "data/published.db"));

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { getWorkerAssetsDir } from "@cloudflare/build-output-utils";
import { verifyBuiltMods } from "./verify-mod-signature.mjs";

const root = resolve(import.meta.dirname, "..");
const { UPDATE_SIGNING_KEY, ...env } = process.env;
const run = (command, args, environment = env) =>
  execFileSync(command, args, {
    cwd: root,
    env: environment,
    stdio: "inherit",
  });

assert(UPDATE_SIGNING_KEY, "Set UPDATE_SIGNING_KEY to the signing key's file");
assert.equal(
  execFileSync("git", ["status", "--porcelain"], {
    cwd: root,
    encoding: "utf8",
  }),
  "",
  "Commit or set aside local changes before deploying",
);

// Builds and signs the mod downloads, so only this step gets the key.
run("pnpm", ["run", "prebuild"], process.env);
run("pnpm", ["test"]);
// The build entry itself, because pnpm would run prebuild again without the key.
run(process.execPath, ["scripts/build.mjs"]);
run("pnpm", ["-w", "run", "verify:redactions"]);
verifyBuiltMods(root, getWorkerAssetsDir(root));
run(process.execPath, ["scripts/smoke-test.mjs"]);
run("cf", ["deploy", "--prebuilt"]);

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  renameSync,
  rmSync,
} from "node:fs";
import { join, resolve } from "node:path";
import {
  BUILD_OUTPUT_ROOT,
  getRootConfigPath,
  getWorkerAssetsDir,
  getWorkerConfigPath,
} from "@cloudflare/build-output-utils";
import {
  digestTree,
  digestFile,
  verifyCandidate,
  verifyData,
  verifySuite,
} from "./release-candidate.mjs";
import { verifyBuiltMods } from "./verify-mod-signature.mjs";

const root = resolve(import.meta.dirname, "..");
const repo = resolve(root, "..");
const assets = getWorkerAssetsDir(root);
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const git = (...args) =>
  execFileSync("git", args, { cwd: repo, encoding: "utf8" }).trimEnd();

function source() {
  assert(
    !git("status", "--porcelain", "--untracked-files=all"),
    "Commit or set aside local changes before verification",
  );
  const version = readFileSync(
    join(root, "src/lib/constants/version.ts"),
    "utf8",
  ).match(/export const COMPENDIUM_VERSION = "([^"]+)"/)?.[1];
  assert(version, "Missing compendium version");
  return {
    revision: git("rev-parse", "HEAD"),
    version,
    lockfile: digestFile(join(repo, "pnpm-lock.yaml")),
    database: digestFile(join(root, "data/compendium.db")),
    gameBugs: digestTree(join(root, "static/game-bugs")),
    images: digestTree(join(root, "static/images")),
    tiles: digestTree(join(root, "static/tiles")),
  };
}

function output() {
  const { buildContext } = readJson(getRootConfigPath(root));
  assert.equal(buildContext.mode, "production");
  assert.equal(buildContext.isPreview, false);
  assert.equal(
    readJson(getWorkerConfigPath(root)).name,
    "ancient-kingdoms-compendium-site",
  );
  verifyData(root, assets);
  for (const name of ["images", "tiles", "game-bugs"]) {
    assert.equal(
      digestTree(join(assets, name)),
      digestTree(join(root, "static", name)),
      "Stale built " + name,
    );
  }
  return digestTree(join(root, BUILD_OUTPUT_ROOT));
}

// Only the deploy entry point supplies an upload callback. No CLI switch
// can turn the verification command into a deploy.
export function runRelease(upload) {
  const parent = join(repo, ".local/releases");
  mkdirSync(parent, { recursive: true, mode: 0o700 });
  const dir = mkdtempSync(join(parent, "candidate-"));
  const path = join(dir, "report.json");
  console.log("Release evidence:", path);
  const started = new Date().toISOString();
  const env = { ...process.env };
  delete env.UPDATE_SIGNING_KEY;
  const run = (command, args, environment = env) =>
    execFileSync(command, args, {
      cwd: root,
      env: environment,
      stdio: "inherit",
    });
  let stageStarted;
  function record(evidence) {
    const { name, status } = evidence.stages.at(-1);
    if (status === "running") {
      stageStarted = performance.now();
      console.log("Release check", name, status);
    } else {
      const seconds = Math.round((performance.now() - stageStarted) / 1000);
      console.log("Release check", name, status, "in", seconds, "s");
    }
    writeFileSync(
      path + ".tmp",
      JSON.stringify(
        { started, mode: upload ? "deploy" : "rehearsal", ...evidence },
        null,
        2,
      ) + "\n",
      { mode: 0o600 },
    );
    renameSync(path + ".tmp", path);
  }
  function tests() {
    const report = join(dir, "suite.json");
    const files = git(
      "ls-files",
      "-z",
      "website/*.test.ts",
      "website/scripts/*.test.mjs",
    )
      .split("\0")
      .filter(Boolean)
      .map((file) => join(repo, file));
    try {
      run("pnpm", [
        "exec",
        "vitest",
        "run",
        "--reporter=json",
        "--outputFile=" + report,
      ]);
      return verifySuite(readJson(report), files);
    } finally {
      rmSync(report, { force: true });
    }
  }
  verifyCandidate(
    {
      source,
      prepare: () => run("pnpm", ["run", "prebuild"], process.env),
      inputs: () => ({
        generated: digestTree(join(root, "src/lib/generated")),
        data: digestTree(join(root, "data")),
        publicAssets: digestTree(join(root, "static")),
      }),
      tests,
      // Use the same build entry as pnpm build, without rerunning prebuild
      // between verification of generated data and prerendering.
      build: () => run(process.execPath, ["scripts/build.mjs"]),
      output,
      // Exits with an error for removed content and for a surface that is not built.
      redactions: () => run("pnpm", ["-w", "run", "verify:redactions"]),
      preview: () => run(process.execPath, ["scripts/check-preview.mjs"]),
      signature: () => verifyBuiltMods(root, assets),
    },
    record,
    upload,
  );
}

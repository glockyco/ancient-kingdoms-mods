#!/usr/bin/env node
/**
 * Runs every check that a release or a change across subsystems needs, one after another.
 *
 * Usage: pnpm check:release
 *
 * A failed check doesn't stop the others, so one run names everything that is wrong. The command fails
 * when any check failed. Each check writes its output to a file in .local/tmp/check-release/.
 */
import { spawnSync } from "node:child_process";
import {
  closeSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { join, relative, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

/** The checks in order. Those after the build read what it made. */
function releaseChecks() {
  const buildTool = ["dotnet", "run", "--project", "build-tool"];
  const testProjects = readdirSync(join(root, "tests"), {
    withFileTypes: true,
  }).filter((entry) => entry.isDirectory());
  return [
    ["database", "pnpm", "check:database"],
    ["changes", "pnpm", "check:changes"],
    ["citations", "pnpm", "check:citations"],
    ["classes", "pnpm", "check:classes"],
    ["redactions", "pnpm", "check:redactions"],
    ["check", "pnpm", "check"],
    ["lint", "pnpm", "lint"],
    ["format", "pnpm", "--filter", "website", "format:check"],
    ["scripts", "pnpm", "test:scripts"],
    ["pipeline", "uv", "run", "--directory", "build-pipeline", "pytest"],
    ["clean-checkout", "pnpm", "check:clean"],
    ...testProjects.map(({ name }) => [
      name,
      "dotnet",
      "test",
      `tests/${name}`,
    ]),
    ["mods", ...buildTool, "build"],
    ["check-mod", ...buildTool, "check-mod"],
    ["website", "pnpm", "--filter", "website", "test"],
    ["build", "pnpm", "build"],
    ["built-redactions", "pnpm", "verify:redactions"],
    ["smoke-test", "pnpm", "--filter", "website", "smoke-test"],
  ].map(([name, ...command]) => ({ name, command }));
}

/** Runs the checks and returns the names of those that failed. */
export function runChecks(checks, { cwd, logs, print }) {
  rmSync(logs, { recursive: true, force: true });
  mkdirSync(logs, { recursive: true });
  const failed = [];
  for (const { name, command } of checks) {
    const log = join(logs, `${name}.txt`);
    const file = openSync(log, "w");
    const started = Date.now();
    const { status, signal, error } = spawnSync(command[0], command.slice(1), {
      cwd,
      stdio: ["ignore", file, file],
    });
    closeSync(file);
    const seconds = Math.round((Date.now() - started) / 1000);
    if (status === 0) {
      print(`ok      ${name} (${seconds}s)`);
      continue;
    }
    failed.push(name);
    const reason = error?.message ?? signal ?? `exit ${status}`;
    print(`FAILED  ${name} (${seconds}s, ${reason}): ${relative(cwd, log)}`);
    print(
      readFileSync(log, "utf8").trimEnd().split("\n").slice(-15).join("\n"),
    );
  }
  return failed;
}

if (import.meta.filename === process.argv[1]) {
  const checks = releaseChecks();
  const failed = runChecks(checks, {
    cwd: root,
    logs: join(root, ".local/tmp/check-release"),
    print: console.log,
  });
  if (failed.length > 0) {
    console.error(
      `${failed.length} of ${checks.length} checks failed: ${failed.join(", ")}`,
    );
    process.exit(1);
  }
  console.log(`All ${checks.length} checks passed.`);
}

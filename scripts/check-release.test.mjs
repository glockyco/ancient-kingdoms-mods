import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { runChecks } from "./check-release.mjs";

const script = (name, code) => ({
  name,
  command: [process.execPath, "-e", code],
});

test("names every failed check, whatever runs after it", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "check-release-"));
  t.after(() => rmSync(cwd, { recursive: true }));
  const logs = join(cwd, "logs");
  const lines = [];

  const failed = runChecks(
    [
      script("exits", "console.log('the reason'); process.exit(7)"),
      { name: "missing", command: ["no-such-program"] },
      script("killed", "process.kill(process.pid, 'SIGKILL')"),
      script("passes", "console.error('fine')"),
    ],
    { cwd, logs, print: (line) => lines.push(line) },
  );

  assert.deepEqual(failed, ["exits", "missing", "killed"]);
  const output = lines.join("\n");
  assert.match(output, /FAILED {2}exits \(\d+s, exit 7\)/);
  assert.match(output, /the reason/);
  assert.match(output, /ok {6}passes/);
  assert.equal(readFileSync(join(logs, "passes.txt"), "utf8"), "fine\n");
});

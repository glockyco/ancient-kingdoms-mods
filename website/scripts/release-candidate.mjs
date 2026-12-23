import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, lstatSync } from "node:fs";
import { join, relative } from "node:path";
import { gunzipSync } from "node:zlib";

export function digestFile(path) {
  assert(lstatSync(path).isFile(), "Expected an ordinary file at " + path);
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

// Include names and contents, never timestamps or absolute checkout paths.
export function digestTree(root) {
  const hash = createHash("sha256");
  let files = 0;
  function visit(path) {
    if (lstatSync(path).isDirectory()) {
      for (const name of readdirSync(path).sort()) visit(join(path, name));
    } else {
      hash.update(JSON.stringify([relative(root, path), digestFile(path)]));
      files++;
    }
  }
  visit(root);
  assert(files > 0, "Empty candidate directory " + root);
  return hash.digest("hex");
}

export function verifySuite(report, expectedFiles) {
  assert(
    expectedFiles.some((name) => name.endsWith(".db.test.ts")),
    "No database tests discovered",
  );
  assert.deepEqual(
    report.testResults.map((file) => file.name).sort(),
    [...expectedFiles].sort(),
    "Incomplete website suite",
  );
  let count = 0;
  for (const file of report.testResults) {
    assert.equal(file.status, "passed", file.name);
    assert(file.assertionResults.length > 0, "No tests in " + file.name);
    for (const result of file.assertionResults) {
      assert.equal(
        result.status,
        "passed",
        "Skipped or failed test in " + file.name,
      );
      count++;
    }
  }
  assert(
    report.success &&
      report.numPassedTests === count &&
      report.numTotalTests === count,
    "Incomplete test report",
  );
  return count;
}

export function verifyData(root, assets) {
  for (const name of ["compendium.db", "search-index.json"]) {
    const source = join(root, "data", name);
    const gzip = source + ".gz";
    assert.deepEqual(
      gunzipSync(readFileSync(gzip)),
      readFileSync(source),
      "Stale compressed " + name,
    );
    const dir = join(assets, "_app/immutable/assets");
    const matches = readdirSync(dir).filter(
      (file) => file.startsWith(name + ".") && file.endsWith(".gz"),
    );
    assert.equal(matches.length, 1, "Expected one built " + name);
    assert.equal(
      digestFile(join(dir, matches[0])),
      digestFile(gzip),
      "Stale built " + name,
    );
  }
}

// All operations are synchronous. Nothing between final comparison and upload
// can regenerate a candidate. Rehearsals omit the upload operation altogether.
export function verifyCandidate(steps, record, upload) {
  const evidence = { stages: [] };
  function stage(name, action) {
    const entry = { name, status: "running" };
    evidence.stages.push(entry);
    record(evidence);
    try {
      const result = action();
      entry.status = "passed";
      record(evidence);
      return result;
    } catch (cause) {
      entry.status = "failed";
      record(evidence);
      throw new Error(
        "Release check failed at " +
          name +
          ". Correct the failure and rerun from the start.",
        { cause },
      );
    }
  }
  stage("source", () => {
    evidence.source = steps.source();
  });
  stage("prepare", steps.prepare);
  stage("inputs", () => {
    assert.deepEqual(
      steps.source(),
      evidence.source,
      "Source changed during preparation",
    );
    evidence.inputs = steps.inputs();
  });
  function unchanged() {
    assert.deepEqual(steps.source(), evidence.source, "Source changed");
    assert.deepEqual(steps.inputs(), evidence.inputs, "Build inputs changed");
  }
  stage("tests", () => {
    evidence.tests = steps.tests();
    assert(evidence.tests > 0, "No tests passed");
    unchanged();
  });
  stage("build", () => {
    steps.build();
    unchanged();
    evidence.output = steps.output();
  });
  stage("redactions", steps.redactions);
  stage("preview", steps.preview);
  stage("signature", steps.signature);
  stage("identity", () => {
    unchanged();
    assert.equal(steps.output(), evidence.output, "Built output changed");
  });
  if (upload) stage("upload", upload);
  return evidence;
}

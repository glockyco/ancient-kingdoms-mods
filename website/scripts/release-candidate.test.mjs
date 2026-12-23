import { test, expect, vi } from "vitest";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import {
  digestTree,
  verifyData,
  verifyCandidate,
  verifySuite,
} from "./release-candidate.mjs";

function fixture() {
  return {
    source: () => ({ revision: "abc", database: "one" }),
    prepare: vi.fn(),
    inputs: () => "inputs",
    tests: () => 1,
    build: vi.fn(),
    output: () => "output",
    redactions: vi.fn(),
    preview: vi.fn(),
    signature: vi.fn(),
  };
}

test("rehearsal and production have identical requirements before upload", () => {
  const steps = fixture();
  const upload = vi.fn();
  const rehearsal = verifyCandidate(steps, vi.fn());
  expect(rehearsal.stages.map((s) => s.name)).toEqual([
    "source",
    "prepare",
    "inputs",
    "tests",
    "build",
    "redactions",
    "preview",
    "signature",
    "identity",
  ]);
  expect(upload).not.toHaveBeenCalled();
  const production = verifyCandidate(steps, vi.fn(), upload);
  expect(production.stages.slice(0, -1)).toEqual(rehearsal.stages);
  expect(steps.build).toHaveBeenCalledTimes(2);
  expect(upload).toHaveBeenCalledOnce();
});

test.each([
  "source",
  "prepare",
  "inputs",
  "tests",
  "build",
  "output",
  "redactions",
  "preview",
  "signature",
])("a failed %s cannot reach upload", (name) => {
  const steps = fixture();
  const upload = vi.fn();
  const record = vi.fn();
  steps[name] = () => {
    throw new Error("injected failure");
  };
  expect(() => verifyCandidate(steps, record, upload)).toThrow(
    /Release check failed/,
  );
  expect(record.mock.lastCall[0].stages.at(-1).status).toBe("failed");
  expect(upload).not.toHaveBeenCalled();
});

test.each(["source", "inputs", "output"])(
  "detects changed %s after preview",
  (key) => {
    const steps = fixture();
    const upload = vi.fn();
    steps.preview = () => {
      steps[key] = () => "changed";
    };
    expect(() => verifyCandidate(steps, vi.fn(), upload)).toThrow(/identity/);
    expect(upload).not.toHaveBeenCalled();
  },
);

test("a green subset or skipped test cannot certify a candidate", () => {
  const file = {
    name: "a.db.test.ts",
    status: "passed",
    assertionResults: [{ status: "passed" }],
  };
  const report = {
    success: true,
    numPassedTests: 1,
    numTotalTests: 1,
    testResults: [file],
  };
  expect(verifySuite(report, [file.name])).toBe(1);
  expect(() => verifySuite(report, [file.name, "b.test.ts"])).toThrow();
  file.assertionResults[0].status = "pending";
  expect(() => verifySuite(report, [file.name])).toThrow();
});

test("missing, stale and ambiguous database assets fail even with unchanged timestamps", () => {
  const root = mkdtempSync(join(tmpdir(), "candidate-"));
  try {
    const dir = join(root, "_app/immutable/assets");
    mkdirSync(dir, { recursive: true });
    mkdirSync(join(root, "data"));
    expect(() => verifyData(root, root)).toThrow();
    for (const name of ["compendium.db", "search-index.json"]) {
      writeFileSync(join(root, "data", name), name);
      writeFileSync(join(root, "data", name + ".gz"), gzipSync(name));
      writeFileSync(join(dir, name + ".hash.gz"), gzipSync(name));
    }
    verifyData(root, root);
    const before = digestTree(root);
    const built = join(dir, "compendium.db.hash.gz");
    writeFileSync(built, gzipSync("stale"));
    expect(() => verifyData(root, root)).toThrow(/Stale built/);
    expect(digestTree(root)).not.toBe(before);
    writeFileSync(join(dir, "compendium.db.old.gz"), gzipSync("old"));
    expect(() => verifyData(root, root)).toThrow(/Expected one/);
    writeFileSync(join(root, "data/compendium.db"), "new");
    expect(() => verifyData(root, root)).toThrow(/Stale compressed/);
  } finally {
    rmSync(root, { recursive: true });
  }
});

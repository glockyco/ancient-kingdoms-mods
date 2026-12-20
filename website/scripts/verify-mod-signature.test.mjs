import { generateKeyPairSync, sign } from "node:crypto";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, expect } from "vitest";
import { digestFile } from "./release-candidate.mjs";
import { verifyBuiltMods } from "./verify-mod-signature.mjs";

test("only the signed manifest and matching built downloads can pass", () => {
  const dir = mkdtempSync(join(tmpdir(), "mod-check-"));
  try {
    const root = join(dir, "website");
    const assets = join(root, "built");
    const input = join(root, "static/mods");
    const output = join(assets, "mods");
    const keys = join(dir, "mods/Shared/Updates");
    for (const path of [input, join(output, "1"), keys])
      mkdirSync(path, { recursive: true });
    const { privateKey, publicKey } = generateKeyPairSync("rsa", {
      modulusLength: 2048,
    });
    writeFileSync(
      join(keys, "release-key.txt"),
      publicKey.export({ format: "der", type: "spki" }).toString("base64"),
    );
    const download = join(output, "1/example.dll");
    writeFileSync(download, "fixture");
    writeFileSync(join(output, "example.dll"), "fixture");
    const body = JSON.stringify({
      mods: [
        {
          id: "example",
          version: "1",
          fileName: "example.dll",
          downloadPath: "/mods/1/example.dll",
          sha256: digestFile(download),
        },
      ],
    });
    const signature = sign("sha256", Buffer.from(body), privateKey).toString(
      "base64",
    );
    const verify = () => verifyBuiltMods(root, assets);
    expect(verify).toThrow(/missing/);
    for (const path of [input, output]) {
      writeFileSync(join(path, "manifest.json"), body);
      writeFileSync(join(path, "manifest.json.sig"), signature);
    }
    verify();
    writeFileSync(download, "changed");
    expect(verify).toThrow(/download differs/);
    writeFileSync(download, "fixture");
    writeFileSync(join(input, "manifest.json"), "changed");
    expect(verify).toThrow(/manifest differs/);
    writeFileSync(join(output, "manifest.json"), "changed");
    expect(verify).toThrow(/does not verify/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

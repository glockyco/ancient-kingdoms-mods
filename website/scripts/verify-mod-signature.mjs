import { constants, createHash, createPublicKey, verify } from "node:crypto";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { getWorkerAssetsDir } from "@cloudflare/build-output-utils";

export function digest(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

export function digestFile(path) {
  return digest(readFileSync(path));
}

function readRequired(path, description) {
  try {
    return readFileSync(path);
  } catch (error) {
    if (error.code === "ENOENT") {
      throw new Error(`${description} is missing: ${path}`, { cause: error });
    }
    throw error;
  }
}

export function verifyModSignature(list, signature, publicKey) {
  const key = createPublicKey({
    key: Buffer.from(publicKey.toString("ascii").trim(), "base64"),
    format: "der",
    type: "spki",
  });
  if (
    !verify(
      "sha256",
      list,
      { key, padding: constants.RSA_PKCS1_PADDING },
      Buffer.from(signature.toString("ascii"), "base64"),
    )
  ) {
    throw new Error(
      "Mod list signature does not verify with the release public key.",
    );
  }
}

/** Checks the finished build. GitHub runs this file before the upload. */
export function verifyBuiltMods(root, assets) {
  const built = join(assets, "mods/manifest.json");
  verifyModSignature(
    readRequired(built, "Mod list"),
    readRequired(built + ".sig", "Mod list signature"),
    readRequired(
      join(root, "../mods/Shared/Updates/release-key.txt"),
      "Release public key",
    ),
  );
  for (const suffix of ["", ".sig"]) {
    if (
      digestFile(built + suffix) !==
      digestFile(join(root, "static/mods/manifest.json" + suffix))
    )
      throw new Error("Mod manifest differs from the signed input");
  }
  for (const mod of JSON.parse(readFileSync(built, "utf8")).mods) {
    // The loader release is hosted separately on GitHub.
    if (mod.id === "melonloader") continue;
    const path = "/mods/" + mod.version + "/" + mod.fileName;
    if (
      mod.downloadPath !== path ||
      digestFile(join(assets, path)) !== mod.sha256 ||
      digestFile(join(assets, "mods", mod.fileName)) !== mod.sha256
    ) {
      throw new Error(
        "Built download differs from the signed manifest for " + mod.id,
      );
    }
  }
}

if (import.meta.filename === process.argv[1]) {
  const root = resolve(import.meta.dirname, "..");
  verifyBuiltMods(root, getWorkerAssetsDir(root));
  console.log("The mod list and its signature match the downloads");
}

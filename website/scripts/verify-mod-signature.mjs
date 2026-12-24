import { constants, createHash, createPublicKey, verify } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export function digestFile(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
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

function verifyModSignature(manifestPath, publicKeyPath) {
  const signaturePath = manifestPath + ".sig";
  const signature = readRequired(signaturePath, "Mod list signature");
  const publicKey = createPublicKey({
    key: Buffer.from(
      readRequired(publicKeyPath, "Release public key")
        .toString("ascii")
        .trim(),
      "base64",
    ),
    format: "der",
    type: "spki",
  });
  if (
    !verify(
      "sha256",
      readRequired(manifestPath, "Mod list"),
      { key: publicKey, padding: constants.RSA_PKCS1_PADDING },
      Buffer.from(signature.toString("ascii"), "base64"),
    )
  ) {
    throw new Error(
      "Mod list signature does not verify with the release public key.",
    );
  }
}

export function verifyBuiltMods(root, assets) {
  const built = join(assets, "mods/manifest.json");
  verifyModSignature(
    built,
    join(root, "../mods/Shared/Updates/release-key.txt"),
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

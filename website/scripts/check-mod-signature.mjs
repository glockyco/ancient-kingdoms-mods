import { verifyModSignature } from "./verify-mod-signature.mjs";
import { fileURLToPath } from "node:url";

const manifestPath = fileURLToPath(
  new URL("../static/mods/manifest.json", import.meta.url),
);
const publicKeyPath = fileURLToPath(
  new URL("../../mods/Shared/Updates/release-key.txt", import.meta.url),
);

try {
  verifyModSignature(manifestPath, publicKeyPath);
} catch (error) {
  console.error(`Cannot deploy mod updates: ${error.message}`);
  process.exitCode = 1;
}

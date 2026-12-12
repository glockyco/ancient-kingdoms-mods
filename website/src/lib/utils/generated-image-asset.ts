import { asset } from "$app/paths";
import type { AssetPath } from "$app/types";

export function generatedImageAsset(path: string): string {
  // The data export generates these paths and their files together. A clean
  // checkout does not have the files for SvelteKit's asset type generator.
  return asset(path as AssetPath);
}

import { fileURLToPath } from "node:url";
import { createBuilder } from "vite";
import { checkDeploymentAssets } from "./check-deployment-assets.mjs";
import { writeSitemap } from "./sitemap.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const mode = process.argv[2] ?? "production";
const builder = await createBuilder({ root, mode });
await builder.buildApp();
await writeSitemap(root);
await checkDeploymentAssets(root, mode);

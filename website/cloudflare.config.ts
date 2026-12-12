import { bindings, defineConfig } from "cf/config";

export default defineConfig(({ mode }) => {
  const demo = mode === "demo";
  return {
    worker: {
      name: demo
        ? "ancient-kingdoms-compendium-demo"
        : "ancient-kingdoms-compendium-site",
      compatibilityDate: "2025-11-27",
      compatibilityFlags: ["nodejs_compat"],
      workersDev: demo,
      domains: demo ? [] : ["ancient-kingdoms.compendiums.org"],
      env: { ASSETS: bindings.assets() },
    },
  };
});

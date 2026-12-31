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
      // An address without a file has to reach the Worker, which answers with
      // +error.svelte and status 404. Leave notFoundHandling unset, because
      // "404-page" can answer before the Worker does, also for "/", which has
      // no file of its own.
      env: { ASSETS: bindings.assets() },
    },
  };
});

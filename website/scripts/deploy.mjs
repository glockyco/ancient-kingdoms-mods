import { execFileSync } from "node:child_process";
import { runRelease } from "./verify-release.mjs";

runRelease(() => {
  const env = { ...process.env };
  delete env.UPDATE_SIGNING_KEY;
  execFileSync("cf", ["deploy", "--prebuilt"], { stdio: "inherit", env });
});

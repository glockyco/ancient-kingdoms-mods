import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { digestFile } from "./verify-mod-signature.mjs";

/**
 * Publishes the build in .cloudflare/output through the workflow publish-site.yml. The packed build has a
 * tenth of the size that an upload to Cloudflare sends, so GitHub's line carries the rest.
 */
export function uploadFromGitHub(root, mode = "production") {
  const run = (command, args) =>
    execFileSync(command, args, { cwd: root, stdio: "inherit" });
  const gh = (...args) =>
    execFileSync("gh", args, { cwd: root, encoding: "utf8" }).trim();

  const folder = mkdtempSync(join(tmpdir(), "site-"));
  const release = `site-upload-${Date.now()}`;
  let drafted = false;
  try {
    const archive = join(folder, "site.tar.zst");
    run("tar", ["--zstd", "-cf", archive, "-C", ".cloudflare", "output"]);
    console.log("Uploading the packed build to GitHub");
    // A draft has no tag and nobody but the owner sees it.
    run("gh", [
      "release",
      "create",
      release,
      archive,
      "--draft",
      "--title",
      `Site upload (${mode})`,
      "--notes",
      "deploy.mjs deletes this draft when the upload ends.",
    ]);
    drafted = true;
    const id = gh(
      "api",
      "repos/{owner}/{repo}/actions/workflows/publish-site.yml/dispatches",
      "--method",
      "POST",
      "-f",
      "ref=main",
      "-F",
      "return_run_details=true",
      "-f",
      `inputs[release]=${release}`,
      "-f",
      `inputs[sha256]=${digestFile(archive)}`,
      "-f",
      `inputs[mode]=${mode}`,
      "--jq",
      ".workflow_run_id",
    );
    run("gh", ["run", "watch", id, "--exit-status", "--interval", "10"]);
  } finally {
    rmSync(folder, { recursive: true });
    if (drafted) run("gh", ["release", "delete", release, "--yes"]);
  }
}

if (import.meta.filename === process.argv[1])
  uploadFromGitHub(resolve(import.meta.dirname, ".."), process.argv[2]);

/**
 * The data that the site is built from, in public GitHub releases, so that GitHub and other checkouts can
 * build a commit without the game. published-data.json names each archive, so a commit fixes its data.
 *
 *   node scripts/published-data.mjs release   checks the data and uploads it
 *   node scripts/published-data.mjs install   downloads the data of this commit
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { digest, digestFile } from "./verify-mod-signature.mjs";

const root = resolve(import.meta.dirname, "..");
const record = join(root, "published-data.json");
const releases =
  "https://github.com/glockyco/ancient-kingdoms-mods/releases/download";
// The tiles change only with the world map, so they have an archive of their own.
const archives = {
  "map-tiles.tar.gz": ["static/tiles"],
  "site-data.tar.gz": ["data/compendium.db", "static/images"],
};

export async function download(release, name) {
  const response = await fetch(`${releases}/${release}/${name}`);
  assert(response.ok, `${release}/${name} answers ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

function filesOf(path) {
  if (statSync(join(root, path)).isFile()) return [path];
  return readdirSync(join(root, path))
    .filter((name) => name !== ".DS_Store")
    .sort()
    .flatMap((name) => filesOf(join(path, name)));
}

const contentsOf = (files) =>
  digest(
    files.map((file) => `${digestFile(join(root, file))} ${file}\n`).join(""),
  );

/** Whether the data in this checkout is the data that the commit names. */
export function isPublished() {
  const recorded = JSON.parse(readFileSync(record, "utf8"));
  return Object.entries(archives).every(
    ([name, paths]) =>
      paths.every((path) => existsSync(join(root, path))) &&
      recorded[name].contents === contentsOf(paths.flatMap(filesOf)),
  );
}

function release() {
  const run = (...args) =>
    execFileSync("pnpm", args, { cwd: root, stdio: "inherit" });
  assert.equal(
    execFileSync("git", ["status", "--porcelain"], {
      cwd: root,
      encoding: "utf8",
    }),
    "",
    "Commit or set aside local changes first",
  );
  // GitHub has neither the export nor the game's code, so only these checks compare the data and the site's
  // rules with them, and what the data hides from players with the finished site.
  for (const check of [
    "check:database",
    "check:changes",
    "check:redactions",
    "check:citations",
    "check:classes",
    "build",
    "verify:redactions",
  ])
    run("-w", "run", check);

  const previous = existsSync(record)
    ? JSON.parse(readFileSync(record, "utf8"))
    : {};
  const data = {};
  const files = {};
  for (const [name, paths] of Object.entries(archives)) {
    files[name] = paths.flatMap(filesOf);
    const contents = contentsOf(files[name]);
    data[name] =
      previous[name]?.contents === contents ? previous[name] : { contents };
  }
  const changed = Object.keys(data).filter((name) => !data[name].release);
  if (!changed.length) return console.log("This data is already in a release");

  const tag = `site-data-${digest(JSON.stringify(Object.values(data).map(({ contents }) => contents))).slice(0, 12)}`;
  const folder = mkdtempSync(join(tmpdir(), "site-data-"));
  try {
    for (const name of changed) {
      const archive = join(folder, name);
      const list = `${archive}.list`;
      writeFileSync(list, `${files[name].join("\n")}\n`);
      execFileSync("tar", ["-czf", archive, "-C", root, "-T", list], {
        env: { ...process.env, COPYFILE_DISABLE: "1" },
      });
      Object.assign(data[name], {
        release: tag,
        bytes: statSync(archive).size,
        sha256: digestFile(archive),
      });
    }
    execFileSync(
      "gh",
      [
        ...["release", "create", tag, "--prerelease"],
        ...changed.map((name) => join(folder, name)),
        ...["--title", "Site data"],
        "--notes",
        "The data that the site is built from. CONTRIBUTING.md explains how a checkout downloads it.",
      ],
      { cwd: root, stdio: "inherit" },
    );
  } finally {
    rmSync(folder, { recursive: true });
  }
  writeFileSync(record, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`Uploaded ${changed.join(" and ")}. Commit ${record}.`);
}

async function install() {
  const existing = Object.values(archives)
    .flat()
    .filter((path) => existsSync(join(root, path)));
  assert(!existing.length, `This checkout already has ${existing.join(", ")}`);
  const data = JSON.parse(readFileSync(record, "utf8"));
  const folder = mkdtempSync(join(tmpdir(), "site-data-"));
  try {
    for (const name of Object.keys(archives)) {
      const bytes = await download(data[name].release, name);
      assert.equal(
        digest(bytes),
        data[name].sha256,
        `${name} is not the archive that published-data.json names`,
      );
      const archive = join(folder, name);
      writeFileSync(archive, bytes);
      execFileSync("tar", ["-xzf", archive, "-C", root]);
    }
  } finally {
    rmSync(folder, { recursive: true });
  }
  console.log("The data of this commit is installed");
}

if (import.meta.filename === process.argv[1]) {
  const action = { release, install }[process.argv[2]];
  assert(action, "Usage: published-data.mjs release | install");
  await action();
}

# Working on this repository

How to set up, run, check, and troubleshoot this repository. How the parts fit together is in [ARCHITECTURE.md](ARCHITECTURE.md), and step-by-step procedures for recurring work are in [`.agents/skills`](.agents/skills/).

## Requirements

The Nix flake's dev shell provides Node and pnpm, Python and uv, the .NET 10 SDK, and `sqlite3`. With nix-direnv it loads in the working tree. Otherwise run `nix develop`. Every command below assumes the dev shell and the repository root.

Three things the shell cannot provide:

- **Ancient Kingdoms, installed by Steam in a CrossOver bottle on macOS.** The tools launch the game through CrossOver's `wine` and drive the bottle's Steam client.
- **MelonLoader in the game**, launched once so that it generates `MelonLoader/Il2CppAssemblies/`. The mods compile against those assemblies. The repository is developed against MelonLoader 0.7.3.
- **A [HotRepl](https://github.com/glockyco/HotRepl) checkout at `../HotRepl`.** `build-tool deploy-host` builds its MelonLoader host, installs it in the game, and produces the `HotRepl.Core` build that HotReplCommands and `tests/HotReplCommands.Tests` compile against.

## Setup

```sh
pnpm install                                  # packages, the Git hooks, and the hotrepl CLI
dotnet run --project build-tool setup         # finds the game and writes Local.props and config.toml
dotnet run --project build-tool deploy-host   # builds HotRepl and installs its host in the game
dotnet run --project build-tool build         # builds every project under mods/
dotnet run --project build-tool deploy        # copies the built mods into the game
```

Close the game before `deploy-host` and `deploy`.

Git ignores the local state: `Local.props` and `config.toml`, the exports in `exported-data/` (all but `README.md`), `.decompiled/` with its `server-scripts` symlink, `website/data/`, and the generated `images/`, `tiles/`, and `mods/` in `website/static/`. It exists only in the primary checkout, so work there rather than in a worktree.

## Workflows

### Export and build the data

A first build runs every step, in this order. Later builds repeat only the steps whose inputs changed.

1. `dotnet run --project build-tool export` exports the game data. Add `--screenshots` on first setup and when the world map changes, and `--update` to update the game through Steam first. The command installs nothing, so the HotRepl host and the mods must already be deployed. It needs a character in the save and refuses to start while the game runs. Each run becomes a new session under `exported-data/` only when every file checks out, as `exported-data/README.md` describes.
2. `./scripts/update-server-scripts.sh <version>` decompiles the installed server code. `<version>` is the `game_version` in the active session's `manifest.json`.
3. Capture zone shots on first setup, when a zone is added, and when a focal point in `build-pipeline/zone_shot_focal_points.json` changes. Authored zones use world focal points. Procedural Chambers shots and illustrations require real entered scratch-run layouts, not a world warp. The [HotRepl skill](.agents/skills/hotrepl-runtime-inspection/SKILL.md#capture-zone-shots) gives the procedure and visual-review gate.
4. `uv run compendium tiles` in `build-pipeline/` stitches the screenshots into the world image and the map tiles.
5. `uv run compendium build` in `build-pipeline/` builds the database and the images. It needs the stitched world image and a zone shot for every published zone. It replaces its outputs only when every step succeeds.

### Run and deploy the site

```sh
pnpm dev          # development server
pnpm build        # prerender the site
pnpm preview      # serve the last build
pnpm --filter website exec playwright install chromium  # once per browser revision
pnpm --filter website check:preview  # exercise a fresh local build without uploading
pnpm verify:release  # rehearse production locally, including signature verification
pnpm cf-deploy       # repeat verification and deploy when authorized
```

Run `check:preview` after `pnpm build`. It starts its own loopback server and uses isolated Chromium contexts. The checks interrupt catalog and map downloads, retry with the keyboard, and inspect mobile details, layer controls, static links and chart labels. Interception runs block service workers so cached responses cannot mask failures. A separate context enables the real service worker, checks database reuse across three map links, then reads the cached bytes offline.

`pnpm dev` and `pnpm build` first run `build-tool publish-mods`, which builds each mod that `website/mod-downloads.json` selects from the newest tag of its releases and publishes it under `/mods/`. Both therefore need `Local.props` and the game install, as well as `website/data/compendium.db`. After a new `compendium build`, restart `pnpm dev` so that it rebuilds the search index and the compressed database copies.

### Verify a production candidate

Start from a clean checkout with the locked dependencies, Chromium, game build inputs, generated images, map tiles and the current database. Follow the [game update procedure](.agents/skills/update-game-version/SKILL.md) when refreshing the source data. Use the private signing key described below only in the release environment. Run `UPDATE_SIGNING_KEY=<file> pnpm verify:release` for a signed rehearsal. It has no upload step. Without the key the unsigned build can exercise the earlier checks and must fail signature verification.

Preparation regenerates the downloads and website inputs. The gate requires every tracked website test file and every test to pass, runs the production build including prerender link and pagination checks, scans the built site for redacted content, and exercises the local preview. The scan needs the full export and fails for a surface that is not built. It checks the signature and both local copies of each signed mod download in the built assets. It compares the source, inputs and Cloudflare output again before upload. The command prints a private report path under `.local/releases/`. Keep its revision, declared game version, digests and stage results with the release record. Never commit reports or credentials. A running or failed stage is incomplete. Correct the problem and start over, including committing any intended generated changes.

For an authorized release, record the previous working deployment and run `UPDATE_SIGNING_KEY=<file> pnpm cf-deploy`. A rehearsal report cannot be reused for publication. Check the public home version, Iron Ore, Urzak’s map marker and the mod manifest after publication. If the deployed site differs, stop further releases, restore the previous working Worker and matching assets through the authorized Cloudflare rollback procedure, then repeat those checks. Get separate authorization if rollback is outside the release scope.

To release a mod, set the version in its `MelonInfo` attribute and add that version with its date and its changes to the mod's `releases` in `website/mod-downloads.json`, newest first. The mod's cards and the website's changelog show those lines. Commit and tag that commit `<id>-v<version>` with the mod's id from the registry, then push the commit and tag. A mod without a release tag, whose tagged build names another version, or whose listed releases omit the newest tagged version stops the build. Create the signing key once with `dotnet run --project build-tool update-key --private <file>` and store the private key in the private Bitwarden vault. For each release deploy, write the private key from Bitwarden to a private file and run `UPDATE_SIGNING_KEY=<file> pnpm cf-deploy`. The deploy verifies the signed mod list before uploading it.

`pnpm -C website cf-deploy:demo` deploys the same build to a separate demo Worker on workers.dev, and `pnpm -C website cf-deploy:redirect` deploys the Worker that redirects the old workers.dev hostname to the site.

The site deploys through the Cloudflare CLI. Log in once before the first production or demo deploy:

```sh
pnpm -C website exec cf auth login --scopes account:read user:read zone:read workers:write workers_scripts:write workers_routes:write workers_deployments:read ssl_certs:write
```

Without `--scopes`, the login asks for every permission the CLI knows, including creating API tokens. The listed scopes cover a production deploy with its assets and custom domain. The redirect Worker still uses Wrangler and its separate login.

### Inspect the running game

```sh
dotnet run --project build-tool launch --wait
pnpm exec hotrepl info --json
pnpm exec hotrepl run world.summary '{}' --json
```

`launch --wait` returns once MelonLoader has loaded. HotReplCommands registers its commands a little later, so an early `run` can fail with `commandNotFound`. Never attach while an export holds the connection. The [HotRepl skill](.agents/skills/hotrepl-runtime-inspection/SKILL.md) covers the typed commands and how to measure live behaviour.

If another session holds the game, ask for a turn in that session's Tern tab and return control afterwards. Do not take over its HotRepl connection.

Leave scratch characters in the state a check produces rather than resetting them afterwards.

Test updater changes on Windows as well as CrossOver. On Windows, launch through Steam in the console session rather than an SSH session.

### Update to a new game version

The [update-game-version skill](.agents/skills/update-game-version/SKILL.md) gives the order and the gates.

## Making changes

- Plan larger work as an OpenSpec change under [`openspec/changes`](openspec/changes/), with a proposal and tasks. Behavior that must keep working belongs in a test, and a reason that a maintainer needs in a comment beside the code. A change record states each decision and the evidence behind it, never who made, approved or rejected it.
- Commit messages follow Conventional Commits, and commitlint checks them. A message explains the change on its own. It names no OpenSpec task or decision numbers, because those are neither unique nor permanent, and no person who asked for or approved the change, because that is not why the change exists.
- Put each new fact in the document that owns it. The [project-documentation skill](.agents/skills/project-documentation/SKILL.md) says which one.
- Keep the invariants in [ARCHITECTURE.md](ARCHITECTURE.md#invariants).

## Working files

Research notes, captures, mood boards, scratch scripts and save copies live in `.local/`, which Git ignores. This applies to agents too: their reports go here, not into `docs/` or an agent's session folder.

```text
.local/
  changes/<change-id>/      material for one OpenSpec change
  research/<date>-<topic>/  exploration not yet tied to a change
  private/                  save copies and other sensitive files
  tmp/                      scratch that can go at any time
```

- Each folder under `changes/` and `research/` starts with a `README.md` that names the question it answers and when it can be deleted.
- Conclusions go into the change's proposal or design, a comment beside the code, or a commit message. Tracked files never link into `.local/`, because nobody else has it.
- A change's folder is deleted once the change is archived. A research folder moves into a change's folder, or is deleted once its conclusions are recorded.
- `pnpm local:status` lists the folders with their size and newest file. It flags folders without a `README.md` and change folders whose change is archived or missing. It deletes nothing.

## Checks

The pre-commit hook runs staged formatting/lint and consistency guards. Run applicable type checks, tests and builds before committing a coherent change, rather than repeating full verification in each hook. CI has no exported database or game install, so database-backed website tests and native mod builds must run locally.

Before a release or a change across subsystems, run everything:

```sh
pnpm check                                   # svelte-check, mypy, vulture, knip, documentation
pnpm lint                                    # ESLint, ruff
pnpm --filter website format:check
pnpm --filter website test                   # includes the database suites
(cd build-pipeline && uv run pytest)
for project in tests/*/; do dotnet test "$project"; done
dotnet run --project build-tool build
pnpm check:citations                         # needs server-scripts
pnpm check:redactions                        # needs the full export
pnpm check:clean                             # the build-pipeline CI gates on a clean checkout of HEAD
pnpm build
pnpm verify:redactions                       # needs that build and the full export
```

`pnpm check:docs` checks the documentation: links, anchors, repository paths, and named commands resolve, every mod has a README, and the front page stays within its budget and lists exactly the published downloads. Mechanics verification covers calculated quantities, eligibility and state transitions, with browser checks for the rendered explanation. Literal prose snapshots are not a correctness gate because wording changes do not establish changed game behavior.

## Troubleshooting

- **A mod build cannot find the game's or HotRepl's assemblies.** Launch the game with MelonLoader once so that it generates its assemblies, check `ANCIENT_KINGDOMS_PATH` in `Local.props`, and run `deploy-host`, which builds `HotRepl.Core` in `../HotRepl`.
- **`export` reports `Timed out connecting to HotRepl` or `HotRepl command catalog not ready`.** The HotRepl host or the mods are missing from the game. Run `deploy-host`, `build`, and `deploy`.
- **`compendium tiles` fails boss-position validation.** The screenshots are incomplete or blank around boss terrain. Fix the loaded mods or the game state, then export with `--screenshots` again.
- **A mod change does nothing in the game.** A Harmony patch that no longer applies, an unregistered command, and a dead coroutine all fail without an error. Read `MelonLoader/Latest.log`, and confirm the change in the running game before reporting it as working.

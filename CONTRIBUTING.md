# Working on this repository

How to set up, run, check, and troubleshoot this repository. How the parts fit together is in [ARCHITECTURE.md](ARCHITECTURE.md), and step-by-step procedures for recurring work are in [`.agents/skills`](.agents/skills/).

## Requirements

The Nix flake's dev shell provides Node and pnpm, Python and uv, the .NET 10 SDK, and `sqlite3`. With nix-direnv it loads in the working tree. Otherwise run `nix develop`. Every command below assumes the dev shell and the repository root.

Three things the shell cannot provide:

- **Ancient Kingdoms, installed by Steam in a CrossOver bottle on macOS.** The tools launch the game through CrossOver's `wine` and drive the bottle's Steam client.
- **MelonLoader in the game**, launched once so that it generates the game's assemblies. The mods compile without the game, against the names in [`lib/game`](lib/game/README.md). The repository is developed against MelonLoader 0.7.5.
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

Git ignores the local state: `Local.props` and `config.toml`, the exports in `exported-data/` (all but `README.md`), `.decompiled/` with its `server-scripts` symlink, `website/data/`, and the generated `images/`, `tiles/`, and `mods/` in `website/static/`. It exists only in the primary checkout, so work there rather than in a worktree. A worktree that you do need installs its own packages with `pnpm install` in a few seconds. Never link its `node_modules` to another checkout.

## Workflows

### Export and build the data

A first build runs every step, in this order. Later builds repeat only the steps whose inputs changed.

1. `dotnet run --project build-tool export` exports the game data. Add `--screenshots` on first setup and when the world map changes, and `--update` to update the game through Steam first. The command installs nothing, so the HotRepl host and the mods must already be deployed. It needs a character in the save and refuses to start while the game runs. Each run becomes a new session under `exported-data/` only when every file checks out, as `exported-data/README.md` describes. Then run `uv run compendium save` in `build-pipeline/`, which saves the export in `~/Documents/game-data/ancient-kingdoms/`, because later exports delete it here.
2. `./scripts/update-server-scripts.sh` decompiles the installed server code.
3. Capture zone shots on first setup, when a zone is added, and when a focal point in `build-pipeline/zone_shot_focal_points.json` changes. The Chambers of Chaos have no fixed place in the world, so their shots need a scratch character that enters a run. The [HotRepl skill](.agents/skills/hotrepl-runtime-inspection/SKILL.md#capture-zone-shots) gives the steps and says how to review the shots.
4. `uv run compendium tiles` in `build-pipeline/` stitches the screenshots into the world image and the map tiles.
5. `uv run compendium build` in `build-pipeline/` builds the database and the images. It needs the stitched world image and a zone shot for every published zone. It replaces its outputs only when every step succeeds.

### Run and deploy the site

```sh
pnpm dev          # development server
pnpm build        # prerender the site
pnpm preview      # serve the last build
pnpm --filter website exec playwright install chromium  # once per browser revision
pnpm --filter website smoke-test  # open the last build's main pages in Chromium
pnpm release:data  # check the data and upload it for GitHub
pnpm cf-deploy     # let GitHub build and publish the site
```

`pnpm dev` and `pnpm build` first run `build-tool publish-mods`, which fetches each mod in `website/mod-downloads.json` from its newest published GitHub release and puts it under `/mods/`. Both therefore need the internet and a `gh` login, as well as `website/data/compendium.db`. `pnpm build` also reads the sitemap of the last deploy, so that a page keeps its date until its visible text changes. After a new `compendium build`, restart `pnpm dev` so that it rebuilds the search index and the compressed database copies.

### Publish

GitHub builds and publishes the site, so everything it needs is in Git or in a public GitHub release:

1. **The data.** After a `compendium build`, run `pnpm release:data` and commit [`website/published-data.json`](website/published-data.json). Anyone can download the data from then on, so ask first. The command needs the full export and `server-scripts`, because only it compares the data with the game. It checks that the database was built from the active export with the current pipeline, that the map shows the world of that export, that all parts name the same game version, that every warning of `compendium changes` and every removal is accepted, and that the cited rules and the races of each class match the decompiled code. Then it builds the site and scans it for anything that the redactions remove. Each message names the command that settles it. Keep the old releases, because older commits are built from them.
2. **The signed list of mods.** After a mod release, run `UPDATE_SIGNING_KEY=<file> pnpm -C website publish:mods` and commit `website/mod-list/`. Players' updaters trust only a list with this signature. The key stays on the maintainer's computer and never goes to GitHub.
3. **The deploy.** Push, wait for "CI Success" and run `pnpm cf-deploy`. It starts [`deploy.yml`](.github/workflows/deploy.yml), where GitHub checks that the data fits the commit and the signature fits the downloads, runs the website tests, builds the site, opens its main pages and uploads it. Then the command checks the live site.

An agent starts the deploy in its own process session, for example with `setsid`, because a job of the chat session can end when a message arrives. When GitHub doesn't work, `pnpm cf-deploy --direct` builds and uploads from this computer. That can take an hour on a slow connection and needs the Cloudflare login below.

A checkout without the game gets the data of its commit with `pnpm -C website install:data` and can then run `pnpm build`.

The workflow reads the secret `CLOUDFLARE_API_TOKEN` and the variable `CLOUDFLARE_ACCOUNT_ID` from the GitHub environment `cloudflare`, which only `main` may use. The token has the role Editor for the Workers `ancient-kingdoms-compendium-site` and `ancient-kingdoms-compendium-demo` and nothing else. A change to the site's domain therefore needs `--direct`.

The release [`live-site`](https://github.com/glockyco/ancient-kingdoms-mods/releases/tag/live-site) keeps the sitemap of the live site. The next build takes the date of each unchanged page from there.

Deploy several changes together. A change to the website's code renames a script that every page loads, so all pages upload again.

To release a mod, set the version in its `MelonInfo` attribute and add that version with its date and its changes to the mod's `releases` in `website/mod-downloads.json`, newest first. The mod's cards and the website's changelog show those lines. Open a pull request and let GitHub merge it with `gh pr merge --auto --rebase`, so that no dependency update gets in between. The rebase gives the commit a new id, so tag it on `main` after the merge as `<id>-v<version>` with the mod's id from the registry, and push the tag. GitHub then builds the DLL, stops when the DLL names another version or the registry lists no changes for it, and puts it into a draft release. Fetch it with `gh release download <tag>`, test it in the game with `pnpm smoke:mod --character <name>`, whose header says what it needs, and publish the draft with `gh release edit <tag> --draft=false`. A published release can't be changed. The next deploy offers the DLL of the newest published release and stops when GitHub's signature for it doesn't match. Create the signing key once with `dotnet run --project build-tool update-key --private <file>` and store the private key in the private Bitwarden vault. For each mod release, write the private key from Bitwarden to a private file, pass its path as `UPDATE_SIGNING_KEY` to sign the list, and delete the file.

`pnpm -C website cf-deploy:demo` deploys the same build to a separate demo Worker on workers.dev, and `pnpm -C website cf-deploy:redirect` deploys the Worker that redirects the old workers.dev hostname to the site.

The site deploys through the Cloudflare CLI. Log in once before the first direct deploy:

```sh
pnpm -C website exec cf auth login --scopes account:read user:read zone:read workers:write workers_scripts:write workers_routes:write workers_deployments:read ssl_certs:write
```

Without `--scopes`, the login asks for every permission the CLI knows, including creating API tokens. The listed scopes cover a production deploy with its assets and custom domain. The redirect Worker still uses Wrangler and its separate login.

### Run the game in a private copy

Exports and mod tests run in a copy of the game with a CrossOver bottle of its own, so they never touch your installation, your saves or your Steam session. The copy has no network and starts without a save. Mod tests play in its scratch database. An export needs a character in the save itself, so create one in the scratch database as the [HotRepl skill](.agents/skills/hotrepl-runtime-inspection/SKILL.md) describes and copy `verification-scratch/game.dat` one folder up, once.

```sh
./scripts/update-game-copy.sh                            # creates the copy, or brings it to the installed version
export LOCAL_PROPS=Local.copy.props HOTREPL_URL=ws://127.0.0.1:18611
dotnet run --project build-tool deploy-host              # once, and after a change to HotRepl
dotnet run --project build-tool build
dotnet run --project build-tool deploy
dotnet run --project build-tool export                   # or launch --wait, then pnpm smoke:mod --character <name>
```

`LOCAL_PROPS` names the settings file that `build-tool` reads, and `HOTREPL_URL` the running game that `hotrepl` and `smoke:mod` talk to. Without them, every command works on the installed game. The game's first start after an update takes a few minutes longer, because MelonLoader generates its assemblies again.

### Inspect the running game

```sh
dotnet run --project build-tool launch --wait
pnpm exec hotrepl info --json
pnpm exec hotrepl run world.summary '{}' --json
```

`launch --wait` returns once MelonLoader has loaded. The game runs without sound unless you add `--sound`. HotReplCommands registers its commands a little later, so an early `run` can fail with `commandNotFound`. Never attach while an export holds the connection. The [HotRepl skill](.agents/skills/hotrepl-runtime-inspection/SKILL.md) covers the typed commands and how to measure live behaviour.

If another session holds the game, ask for a turn in that session's Tern tab and return control afterwards. Do not take over its HotRepl connection.

Leave scratch characters in the state a check produces rather than resetting them afterwards.

Test updater changes on Windows as well as CrossOver. On Windows, launch through Steam in the console session rather than an SSH session.

### Update to a new game version

The [game-update skill](.agents/skills/game-update/SKILL.md) gives the order and the checks, from saving the old version to the live site.

## Making changes

- Take larger work from the [roadmap](ROADMAP.md), and remove an entry once its work is live. An entry says why the work matters and what done looks like. Behavior that must keep working belongs in a test, and a reason that a maintainer needs in a comment beside the code.
- Commit messages follow Conventional Commits, and commitlint checks them. A message explains the change on its own. It names no task or decision numbers, because those are neither unique nor permanent, and no person who asked for or approved the change, because that is not why the change exists.
- Put each new fact in the document that owns it. The [project-documentation skill](.agents/skills/project-documentation/SKILL.md) says which one.
- Keep the invariants in [ARCHITECTURE.md](ARCHITECTURE.md#invariants).

## Page design

Page types may look different. Before you change one, name the problem a player has with it, and keep what already works, such as the summary at the top of every monster and NPC page, which mirrors the in-game bestiary. Do not imitate the game's windows, frames or fonts, because they make pages harder to read.

- Give every page of a type the same sections in the same order, so that a reader finds a fact in the same place on each of them. Show the basic facts of a thing on its page even when a tooltip or a table states them too.
- Give every section a heading with the icon of its topic, so that a reader can scan for it. Indent the parts of a section with `grouped`.
- Show a symbol by its topic from `src/lib/icons/topics.ts` with `TopicIcon`, also on the map and in menus. Each symbol stands for one thing in one color and suits the game's medieval setting. Add a topic there when none fits, and give entries that stand next to each other in an overview different topics.
- Order sections the way a player needs them. On a monster page, how to win the fight comes before what it drops.
- Keep pages short, and page long tables instead of showing every row. A mechanics page stays one page however long it is, because readers search it with Ctrl+F. Give it a contents list in `src/lib/data/mechanics-sections.ts` instead, which also supplies the headings of its sections.
- Name every icon in visible text, because a phone has no tooltips.
- Leave out text that reads the same on every page, and link to the mechanics page that explains it.
- Look at the finished page on a desktop and a phone, in the dark and the light theme.

## Working files

Research notes, captures, mood boards, scratch scripts and save copies live in `.local/`, which Git ignores. This applies to agents too: their reports go here, not into `docs/` or an agent's session folder.

```text
.local/
  changes/<topic>/          material for work in progress
  research/<date>-<topic>/  exploration before any work is decided
  private/                  save copies and other sensitive files
  tmp/                      scratch that can go at any time
```

- Each folder under `changes/` and `research/` starts with a `README.md` that names the question it answers and when it can be deleted.
- Conclusions go into the roadmap, a comment beside the code, or a commit message. Tracked files never link into `.local/`, because nobody else has it.
- A folder under `changes/` is deleted once its work is live, and a research folder once its conclusions are recorded.
- `pnpm local:status` lists the folders with their size and newest file, and flags folders without a `README.md`. It deletes nothing.

## Checks

The pre-commit hook formats and lints the staged files and runs a few quick consistency checks. Before you commit, run the type checks, tests and builds that cover your change. CI builds the mods and the site, but with the published data. Run the website tests that read the database here after you change the pipeline.

Before a release or a change across subsystems, commit and run everything:

```sh
pnpm check:release
```

[`scripts/check-release.mjs`](scripts/check-release.mjs) lists the checks. It goes on after a failure, so one run names everything that is wrong, and it writes the output of each check to `.local/tmp/check-release/`. It needs the full export, `server-scripts` and a `gh` login, and takes about 15 minutes, almost half of them for the build of the site. Its `pnpm check:clean` tests the last commit rather than the working tree.

`pnpm check:docs` checks the documentation: links, anchors, repository paths, and named commands resolve, every mod has a README, and the front page stays within its budget and lists exactly the published downloads. For a mechanics page, test its numbers and conditions, and read the page in a browser. Don't write tests that compare its wording.

## Troubleshooting

- **The upload of `pnpm cf-deploy --direct` ends with `fetch failed`.** The connection to Cloudflare dropped during a large request. Compare IPv4 and IPv6, because one can fail while the other works, and look for maintenance on cloudflarestatus.com. Small requests can succeed all the same.
- **`pnpm cf-deploy --direct` uploads every file and then ends with `Authentication error [code: 10000]`.** The Cloudflare login lasts an hour and expired during the upload. The old version stays live. From the repository root, renew the login with `pnpm -C website exec cf auth whoami`, publish the uploaded files with `pnpm -C website exec cf deploy --prebuilt`, run `node website/scripts/verify-live.mjs` and copy `website/data/compendium.db` to `website/data/published.db`.
- **A mod build cannot find a HotRepl type.** Run `deploy-host`, which builds `HotRepl.Core` in `../HotRepl`.
- **A mod build cannot find a game type.** The mod names an assembly that `lib/game` lacks. Run `dotnet run --project build-tool update-references`, which adds every assembly a mod project references.
- **`export` reports `Timed out connecting to HotRepl` or `HotRepl command catalog not ready`.** The HotRepl host or the mods are missing from the game. Run `deploy-host`, `build`, and `deploy`.
- **`compendium tiles` fails boss-position validation.** The screenshots are incomplete or blank around boss terrain. Fix the loaded mods or the game state, then export with `--screenshots` again.
- **A mod change does nothing in the game.** A Harmony patch that no longer applies, an unregistered command, and a dead coroutine all fail without an error. Read `MelonLoader/Latest.log`, and confirm the change in the running game before reporting it as working.

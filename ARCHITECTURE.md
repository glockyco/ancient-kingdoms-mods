# Architecture

How the parts of this repository fit together, for anyone changing its code. Setup and workflows are in [CONTRIBUTING.md](CONTRIBUTING.md), and step-by-step procedures are in [`.agents/skills`](.agents/skills/).

## Bird's-eye view

The compendium publishes what the installed build of Ancient Kingdoms contains. MelonLoader mods read the data out of the running game, a Python pipeline turns the exports into a SQLite database, images, and map tiles, and a SvelteKit site prerenders its pages from that database. Mechanics that the export cannot carry are hardcoded in the pipeline or the site and cite the decompiled server code they come from.

```text
game ──export──> exported-data/ ──compendium──> website/data/, website/static/ ──build──> site
game ──decompile──> server-scripts/ ──cited by──> hardcoded mechanics
```

## Code map

- `mods/`: MelonLoader mods (C#, `net6.0`), catalogued in [`mods/README.md`](mods/README.md). DataExporter and MapScreenshotter produce the exports. HotReplCommands registers typed HotRepl commands that `build-tool` and agents drive. The rest are player and gameplay mods.
- `build-tool/`: a .NET CLI. `Commands/CommandCatalog.cs` lists its verbs. `Game/` finds the install in the CrossOver bottle, launches it through Wine, and owns the installation and endpoint session locks used by export. `HotRepl/` runs exports over the HotRepl connection.
- `build-pipeline/`: the `compendium` CLI. `loaders/` read the exports into SQLite in the order `loaders/catalog.py` declares, `denormalizers/` derive the tables the site reads, `redactions/` removes withheld content, and `citations/` verifies `Source:` comments. `schema.sql` is the database schema, and `zone_shot_focal_points.json` frames the zone shots.
- `website/`: the SvelteKit site. Routes under `src/routes/` load their data at build time. `src/lib/entities/entity-manifest.json` declares each entity kind's routes and search kind. `src/lib/map/marker-registry.ts` declares every map marker layer.
- `tests/`: C# tests for the mods and `build-tool`. They compile repository sources and need no game install.
- `lib/game/`: the names in the game's code that the mods compile against, made by `build-tool update-references`.
- `scripts/`: the server-script snapshot script and the clean-checkout check.
- `openspec/`: plans for larger work, each with a proposal and tasks.
- `website/src/lib/data/game-bugs.ts`: defect reports about the game itself, for its developer.

## Boundaries

- **Game to pipeline.** Only `exported-data/` crosses: the export session that `active-session.json` selects, which every reader verifies against its manifest, and the screenshots. The pipeline never reads the game install. `exported-data/README.md` describes the layout.
- **Evidence.** `server-scripts/` is decompiled from the dedicated server that ships with the game. It is evidence for hardcoded mechanics, never export input. The mods compile against `lib/game/`, which holds only the names in the game's code, so game behavior is read in `server-scripts/`.
- **Pipeline to site.** The site reads `website/data/compendium.db` and the files under `website/static/` that the pipeline writes. Pages are prerendered from the database with better-sqlite3, except the home page, which renders in the Cloudflare Worker to compare the published version with the live game. Content that search engines should index is in the prerendered HTML. A control may need JavaScript, and one that does nothing without it carries the `js-only` class.
- **Build to browser.** In the browser, MiniSearch serves search and sql.js reads a compressed, content-hashed copy of the database without the indexes and the columns that only the build reads. `website/scripts/browser-database.mjs` lists those columns. Only `website/src/lib/database-assets.ts` imports those archives.
- Item sources, reverse uses, requirements and eligible locations come from the [shared acquisition model](website/src/lib/acquisition/). Server and browser adapters supply database rows to the same assembly and projections, so pages, map popups and metadata show the same result.
- **Tooling to game.** `build-tool` and agents control the running game only through typed HotRepl commands. HotRepl serves one client, and a new client disconnects the current one.

## Invariants

- Exporters read authoritative runtime data and never infer a value from a name, a threshold, or proximity. The [export-game-data skill](.agents/skills/export-game-data/SKILL.md) holds the full data contract.
- Missing game data, files, or runtime objects fail the operation. A default is valid only where a field's contract defines absence. `FieldDefaultValueHookFix` is the one sanctioned exception: when its lookup fails, it logs an error and leaves Il2CppInterop's own lookup in place.
- Export DTOs keep absent optional references nullable rather than substituting empty identifiers or positions, so serialization preserves the distinction between missing data and a real value. Every declared field is written, with null for none, and the pipeline stops at one that is missing from the file. Supply required identity and location data when constructing a DTO. Match constructor parameter names to JSON properties so configured snapshots can deserialize them.
- A hardcoded mechanic cites the decompiled code it comes from, as `// Source: server-scripts/File.cs:Member — claim`, with `#` in Python and `<!-- -->` in Svelte markup. `compendium citations check` fails when a cited member changes, and when a comment names a file or line numbers instead of a member. In `mods/`, it also rejects a `Source:` comment that names a website file or leaves out the `server-scripts/` prefix. In a long member, the claim names the expression it rests on. A pass proves only that the members did not change.
- Shared numeric game calculations live in `website/src/lib/calculation/` and run both at prerender and in the browser. The database stores their inputs and parameters, never their result for a particular character. A check of a character's requirements uses only the facts it is given. It reports a missing fact as unknown, not as a failed requirement. A fact the game computes with a function of its own comes from the export, which calls that function. A calculator covers the reader's own character and takes no input for a target's defenses. The site has no combat damage simulator, because nothing checks such results against the running game.
- Stat names and formats come from the catalogue in `mods/DataExporter/StatCatalog.cs`, which reads the names from the game. Website code takes them from `website/src/lib/stats.ts` and defines no stat name, percent rule or formatter of its own.
- Redaction rules live in `redactions.toml` with their reasons. `compendium build` removes everything a rule reaches, every published output applies the rules, and `redactions.lock.json` records each removal.
- A session that creates or changes characters first redirects the game to the scratch database with `game.useScratchDatabase`. A refused redirect means quit and relaunch.
- Generated output changes only through its producer. An export session is never modified after promotion, and nothing in `exported-data/` is maintained by hand. Class metadata and static faction data are the two hand-maintained inputs, in `build-pipeline/curated/`. Some generated files are tracked: `website/src/lib/generated/`, `website/static/og-default.png`, the mechanics snapshots, the monster skill casts that Pocket Compendium's tests read, and its icons, which `pnpm --filter website gen:mod-icons` renders.
- `citations.lock.json` and `redactions.lock.json` change only through `compendium citations sync` and `compendium redactions sync`, because each entry records a check that ran.

## Cross-cutting concerns

- **Versions.** The installed Steam build, the references in `lib/game/game.json`, the snapshot recorded in `server-scripts/SNAPSHOT.toml`, and the published `COMPENDIUM_VERSION` in `website/src/lib/constants/version.ts` agree after a game update. The snapshot supplies evidence for hardcoded mechanics. The published version identifies the site's data.
- **The player's save.** `build-tool export` enters the world as the character in the player's save whose name sorts first. Zone-shot capture uses a character created with `character.create` in the scratch database. The [HotRepl skill](.agents/skills/hotrepl-runtime-inspection/SKILL.md#redirect-before-database-access) describes the redirect.

## Game runtime facts

These hold for mod, exporter, and HotRepl code alike.

- Il2CppInterop exposes a game field as a property, so reflection by field name finds nothing.
- `GetComponents<T>()` returns every match wrapped as `T`. All six attribute components report `PlayerAttribute`, so tell them apart by the member that holds them.
- On a client of a remote server, a plain server field reads as zero, and a SyncVar write changes only the local copy. Branch on `NetworkServer.active` and say which source a figure comes from. The [client and server reference](.agents/skills/hotrepl-runtime-inspection/references/client-and-server.md) lists what a client can read and change.
- A refused engine call returns normally and changes nothing. Read the value, act, then read it again.
- Times defined on the server, such as respawn deadlines, use `NetworkTime.time` plus the network manager's `offsetNetworkTime`, the sum that the game's `getServerTimeCorrected()` returns.
- `Object.FindObjectsOfType` and `FindObjectsByType` walk every object in the scene, so in the World scene a call stalls the frame for tens of milliseconds whatever it finds. Code that runs during play learns of monsters and gathering spots through a postfix on their `Start`, as Pocket Compendium's tracker does.

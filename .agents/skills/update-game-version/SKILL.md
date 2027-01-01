---
name: update-game-version
description: Update decompiled evidence, exporters, generated data, citations, redactions, mechanics, and the published version. Use when a new Ancient Kingdoms patch is released.
---
# Update the game version

The server-script diff is the planning source. A changelog omits implementation details and combines unrelated changes. Obtain the target version, changelog, and whether the world map changed.

Track the target build, source diff, exported session and remaining checks together. Recheck the build identity after a handoff or interruption. Report material findings and keep independent checks moving. Resolve decisions from repository evidence where possible. Ask directly when a consequential choice remains open. Push and deploy only with authorization for those actions.

## 1. Acquire and diff evidence

See `scripts/update-server-scripts.sh` for the evidence-acquisition commands and snapshot behavior.

A Discord message from the Creator Dashboard announces each new version.

Check the public Steam build for app 2241380 using the [SteamDB patch list](https://steamdb.info/app/2241380/patchnotes/). If it is unavailable, compare the installed Steam application manifest with the public branch returned by Steam app info. Confirm the target version in the running client before decompiling. Verify the final export manifest records that same version and build, the intended locale and a complete export.

If the installed build stays behind, inspect Steam’s download queue and content log first. Allow an active download to finish. A stale client can report the old build as current. Try a normal Steam restart when safe. Ask before stopping unrelated bottle processes or changing Steam caches.

Run `diffodil check` next. It compares the server code of the installed build with the last finished one and lists each changed member with the files that cite, patch or use it, and new fields that the exporter may have to read. `diffodil show <member>` prints one diff, `diffodil show --linked` all changes with a link, and `diffodil guide` explains the rest. Without an older build on this computer, name a kept copy of the game, such as `--from 27780548=.local/game/client-0.10.9.6`. It reads the client's mods only after MelonLoader has regenerated its assemblies, so use `check-mod` in phase 3 for them. Its `.diffodil/` folder holds game code and ignores itself in Git.

Use the list to plan the phases below, and mark what you have handled with `diffodil done <member>... --note "<what you did>"`. Once nothing is open, commit `diffodil.done.json` with the version publication, so that the next patch is compared with this build.

Read focused diffs for every game field used by DataExporter and every mechanic named by the changelog. When a diff touches a cited member, confirm that the member still holds the code its claim describes. Verification compares content, so a passing check proves that the member did not change, not that the claim describes it.

Decompiled scripts are evidence, not export input.

## 2. Reconcile citations first

Run `uv run compendium citations review` in `build-pipeline/` before `citations sync`. For each cited member that changed since the locked snapshot, it prints the code diff once and then every claim that cites it. Check each claim against the diff. After a sync the lock names the new build, so pass `--old-build <steam build id>` to see the same diffs again.

See `build-pipeline/src/compendium/commands/citations.py` for citation-check statuses and the other commands.

The check cannot detect when a patch falsifies a claim but reports only `changed`. Record that claim in this phase's commit body, and fix it with its code in phase 4.

Cite the member that holds the rule. When the member is long, name the expression in the claim, so that its next diff can be read against it.

The order and veteran levels in `website/src/lib/data/next-steps.ts` come from players. Review them when a patch adds a dungeon or changes how hard one is. The parties in `website/src/lib/data/choosing-mercenaries.ts` come from players too. Review them when a patch changes mercenaries.

A curated value that restates a game rule needs the same reconciliation, and the ledger does not
cover it:

```bash
uv run compendium classes check-races
```

The pairing is typed by hand, and the game holds it in the character creator. This command compares
the two and names each disagreement. A failure means the patch added a class or changed which classes
a race allows. Correct `build-pipeline/curated/classes.json`. The build reads that file directly, so
the correction needs no new export.

Compare the factions and reputation tiers in `build-pipeline/curated/static_data.json` with
`UIFactions.cs` by hand, because no command checks them.

Commit this phase before you change an exporter. A mechanic whose cited member the patch removed belongs in this commit, because `citations sync` refuses a citation that names no member.

## 3. Update exporter compatibility

See `build-tool/Commands/CommandCatalog.cs` for the update, launch, build, deploy, and export workflow.

Start the game once so that MelonLoader generates its assemblies, then run `dotnet run --project build-tool update-references` and check the released mods with `dotnet run --project build-tool check-mod website/static/mods/*.dll`. It names every game member and Harmony hook that the patch removed or changed, so a mod that needs a fix shows before anyone starts it. It can't see an object that a mod looks up by its name in the game's interface, or a method that now does something else. `pnpm smoke:mod --character <name>` finds those in the running game, and names each part of the mod that no longer works. Commit `lib/game` before the changes that need it.

When an exporter reads a changed field, update its model, exporter, pipeline schema, and validation before generating new data. MelonLoader must regenerate IL2CPP assemblies after a Unity or metadata change.

Bring the private copy to the new version and export there, as [CONTRIBUTING.md](../../../CONTRIBUTING.md#run-the-game-in-a-private-copy) describes. Add `--screenshots` when the map changed.

Before each new export, copy the active session from `exported-data/sessions/` to a dated folder outside the repository. The exporter's retention deletes older sessions, and the raw data of an old game version can't be exported again. Keep the published `compendium.db` of that version beside it.

Compare export digests, then inspect changed getters even when asset values match. For example, `ScriptableSkill.GetEnergyCost` can change the amount a cast consumes without changing the linear cost fields. `compendium build --check` names each world file that changed since the map screenshots. Compare the map with the game then, and capture it again or run `compendium tiles --accept-world`. Deployment copies Release DLLs but does not prune stale DLLs.

## 4. Regenerate consumers

See `build-pipeline/src/compendium/cli.py` for `tiles`, `build`, and `redactions check`.

After `build`, run `uv run compendium changes`. It compares the database with the published one and first lists vanished entries, lost pictures and columns that lost their values, which a broken export causes more often than a patch does. Explain each of them, then run `compendium changes --accept`, because the deploy stops at a warning nobody accepted. `compendium changes items` lists every change in one table.

Tile validation must pass before replacement. Investigate redaction drift. Run `uv run compendium redactions sync` only after every new decision is explained.

Treat each changelog line as a lead. Check what changed in the game and which exports, guides, calculators, search results and popups depend on it. Choose no change, regenerated data, a correction or new guidance. Use [player-first writing](../player-first-writing/SKILL.md) for affected surfaces. Recheck worked examples and default assumptions against the regenerated data. Remove stale restrictions and resolved warnings.

Describe current play on the website. Retain failure costs and exceptions that change the decision. Revise surrounding wording if a number alone leaves the wrong impression. Keep mod release notes focused on the visible change. Resolve routine edits directly and raise genuine design choices with the available evidence.

Fix each claim that phase 2 recorded, together with the code that carries it. New data also invalidates tests that assert on it, so treat each one as its own concern.

The website build regenerates `website/src/lib/generated/`, including the stat vocabulary from the export's `stats.json`. Read that module's diff: a renamed stat or a changed format reaches every page that names the stat, so check those pages before you commit it with the generated data.

Run `pnpm --filter website test item-sources.db source-coverage.db`. Review changes to the public gaps one item at a time against the export, including indirect offers and chest parents. Check the index, detail text, search and metadata together. A missing path does not establish removal. Keep withheld information out of public links and counts.

Compare item, gathering resource and map odds under matching tool and skill assumptions. Verify conditional rewards separately from per-attempt chances, including blocked, zero and missing outcomes. Check changes to pack quantities, eligibility, carried grants, vendor offers, recipes and tooltip text against the dated Arrow observation. If a delivery path changed, verify that path independently on a redirected scratch character. Record build, inputs, price, inventory delta and remaining pack count. Preserve the last observation date and flag any untested path explicitly.

Review each entry in `website/src/lib/data/game-bugs.ts` against the server-script diff and the new export. `compendium citations review` names the entries whose cited members changed. Set `review` to what you checked and whether it still supports the finding. Update the observed version and Steam build only after repeating the in-game test on a redirected scratch character. Mark unresolved cases explicitly and qualify any related advice. Remove confirmed fixes together with their GameBugNote references and evidence images. Check the registry test, search, footer, links and static evidence on the built site.

Read the Discord and Steam posts written since the last update, including replies in older Steam threads, and check them against the game data for new boss tips, guide corrections and recurring questions. Only after reading them, set `TIPS_READ_UNTIL` in `website/src/lib/data/boss-tips.ts` to the day up to which you read. Boss pages show that date to players, so leave it unchanged when you only checked the old tips against the new version.

Review the answers in `website/src/lib/data/faq.ts` whose sources changed. Answers repeat numbers from the guides, such as caps, prices and levels, so a changed guide often needs its answer changed too.

**When the patch adds a class:** review silent omissions in `website/src/lib/utils/classes.ts`, `website/src/lib/data/classes/guide.ts`, the class count in `website/src/routes/classes/+page.svelte`, the growth table in `website/src/routes/mechanics/experience/+page.svelte`, and any hard-coded class pickers. `classes check-races` and exporter skill classification fail loudly; passing them does not cover these consumers.

A patch can edit the in-game Adventurer's Guide. `website/src/lib/data/game-guide/coverage.db.test.ts` names every guide article that is new, removed, or edited since its compendium section was reviewed. For each named article, update the section and its digest in `coverage.ts` together.

Follow the [contributor checks](../../../CONTRIBUTING.md#checks) for mechanics verification.

## 5. Publish and verify the release

Set `COMPENDIUM_VERSION` in `website/src/lib/constants/version.ts` last. The live-version banner depends on it. Publication is the final gate, so confirm that no claim recorded in phase 2 is still false.

The ledger version and `COMPENDIUM_VERSION` describe different things. The ledger names the snapshot the anchors describe, and `COMPENDIUM_VERSION` names the published data. The two differ from phase 2 until this step.

Run focused tests as each concern lands. Before publishing, reconcile citations:

```bash
uv run compendium citations check
```

Review the changed pages in dark mode first on desktop and phone, then check light mode. Distinguish development results from the built candidate and live release. Confirm the game export, pipeline database, map if changed, mechanics pages, downloads, and live version banner.

Before asking to push, start the dev server and list one entry per page that shows a change: its full URL with scheme, host and port, because a bare path cannot be opened from the terminal, what is different there with the old value where one existed, and the changelog line it answers. Name the input to try where a calculator or example shows the change. A change that reaches every item page gets one example item page. Below the entries, list only the changelog lines that no page shows, each with its treatment from phase 4, so a wrong call shows before the deploy. For example:

```markdown
- http://127.0.0.1:5173/mechanics/combat#buffs-and-debuffs: Wisdom adds 180% instead of 200% to maximum Hit Points, and the calculator's default example now gives +114 Armor Class (0.10.6.3: "Reduced the Wisdom bonus to max health and AC buffs by 10%")
- http://127.0.0.1:5173/mechanics/world: new paragraph on how each extra player strengthens monsters and boss loot (0.10.6.2: "each additional player increases monster HP")

Not shown on a page:
- Carried by the export: Wurmslayer, stack sizes, Valaark nerfs
- Nothing: chat speech bubble, journal tab fix
```

The website's install guide, `/mods/install`, sends players to a fixed MelonLoader build, published as a GitHub release of this repository, because official MelonLoader cannot load the current Unity version. Settle it at every patch:

- An official MelonLoader release loads the game: delete the release with `gh release delete <tag> --cleanup-tag`, and change `mods/INSTALL.md` and the install guide's download to a plain instruction to install MelonLoader.
- The installed loader still loads the game without changes, also after a Unity update: keep the release. The update code builds the Unity files from the game's server folder, and the first start regenerates the game assemblies. Rebuild it only when the published FieldDefaultValueHookFix changed or `loader/loader.json` must list the game's new metadata or Unity version.
- The installed loader needed a change to load the game: rebuild the release from the loader that works locally, or delete it and change `mods/INSTALL.md` and the install guide's download.

`loader/` holds what the release adds to the working loader: `loader.json`, which names the build number, the Cpp2IL version and the IL2CPP metadata and Unity versions the build loads mods for, the `README.txt` template, and `Source/` with the Cpp2IL patches and the licences. Cpp2IL is built from commit b5ad444 with the patches in `loader/Source/Cpp2IL-patches/` applied in order. Patch 0002 removes every `Console.ReadLine` from `Program.Main`. MelonLoader runs Cpp2IL with a hidden console of its own, so on Windows nobody can answer its Enter prompt, and after an error the game's start waits until Cpp2IL is ended. CrossOver doesn't show this wait, so test the failure path on Windows. Keep the patch in every rebuild. When the loader changes, add the patch to `Source/`, update `Source/README.txt`, raise the build number in `loader.json`, and list exactly the metadata and Unity versions the build was tested on, because the update code turns mods off for anything else.

To rebuild, run `dotnet run --project build-tool -- package-loader`. It takes `version.dll` and `MelonLoader/` from the game install, leaves out everything derived from the game's code or Unity's assemblies, resets `Config.cfg` so the first start regenerates, adds the updater plugin and update code built in Release, `Mods/FieldDefaultValueHookFix.dll` from `website/static/mods/`, and writes `README.txt` from `mods/INSTALL.md`. It refuses a `loader.json` that doesn't list the install's metadata and Unity versions. Test the zip in the game install with the original files moved aside: regeneration, main menu, and world entry on the scratch database. Then run `python3 loader/test-update.py <zip>`, which updates a copy of the game from the version players have now. An update keeps files such as `Config.cfg` that a fresh install replaces, so a zip that works on its own can still leave updated players without mods.

To publish a build, run `package-loader` again with `--release melonloader-build-<build number>`, which records the zip's address, size and SHA-256 in `loader/release.json`. Commit `loader/release.json`, ask before publishing, and create the release with `gh release create <tag> <zip>` after the merge and before the deploy. The deploy's `publish-mods` lists the build in the signed mod list, so the install guide links it and players with "Install updates for me" install it at their next start. A build that changes files MelonLoader loads before plugins, such as `MelonLoader/net6/`, `version.dll` or the updater plugin, takes those players one start without mods and a restart dialog. A build that changes only Cpp2IL, the assembly generator or `loader.json` applies in the same start.

A mod whose shipped code or text changed since its last release tag needs a new release, so players do not keep stale rules. Follow the mod release steps in `CONTRIBUTING.md`, and commit and tag it before asking to push.

Commit coherent concerns as they pass, in this order:

1. citation reconciliation, with any mechanic it had to carry
2. exporter contract
3. each mechanic with its prose and snapshots
4. the tests the new data invalidated
5. generated data
6. redaction ledger
7. map artifacts
8. version publication

The pre-commit hooks read the working tree, not the staged change. A staged source file runs `citations check`, and a staged schema, loader, or redaction file runs `redactions check`. Sync the citation ledger in the commit that adds its citations, with later concerns' edits set aside while you sync. When the exporter contract changes the schema or a loader, commit the redaction ledger before it. The parity hooks regenerate the fixtures in `tests/PocketCompendium.Tests/Fixtures/` from the rebuilt database and fail while the regenerated file is unstaged, so stage a fixture with the first commit that triggers its hook, even when that commit belongs to an earlier concern in this order.

Follow the commit conventions in `CONTRIBUTING.md`. Keep each completed concern independently verifiable.

After committing the version update, ask before you [publish](../../../CONTRIBUTING.md#publish).

## Known runtime failures

The Pocket Compendium update code builds the Unity dependency archive from `server/server_Data/Managed` when the server folder ships the game's Unity version. If MelonLoader still reports a missing Unity dependency, check the `[Pocket_Compendium_Updater]` lines in `MelonLoader/Latest.log` for the reason. If world entry crashes in `Class_GetFieldDefaultValue_Hook`, verify the existing `FieldDefaultValueHookFix` against the new build. Do not add another fallback while it works.

An engine update can move the game to a Unity version the installed MelonLoader cannot load. Cpp2IL then reports an unsupported metadata version, or the log says `No Support Module Loaded!`. Set `debug_mode = true` in the game's `UserData/Loader.cfg` to log the support module's exception, and restore it afterwards. No export can run until the loader works, so check the MelonLoader, Cpp2IL and Il2CppInterop releases first. A locally patched loader is acceptable only after its class layout matches the il2cpp API at runtime, because a wrong offset corrupts data without crashing. [LayoutProbe.cs](scripts/LayoutProbe.cs) runs that check, and its header says how to build it in.

Cpp2IL does not clear `MelonLoader/Dependencies/Il2CppAssemblyGenerator/Cpp2IL/cpp2il_out`. After an engine update, remove the files older than the last generation run, or interop generation resolves types from assemblies of the previous build.

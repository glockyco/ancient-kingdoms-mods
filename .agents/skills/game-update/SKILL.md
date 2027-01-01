---
name: game-update
description: Bring the compendium and the mods to a new version of Ancient Kingdoms, from saving the old build to the exporters, data, citations, redactions, guides, mod releases and the published version. Use when a new Ancient Kingdoms patch is released.
---
# Update to a new version of Ancient Kingdoms

Read the common rules first: `skill://game-update-steps`. If your agent can't open that address, read [the same file on GitHub](https://github.com/glockyco/omp-agent-setup/blob/main/plugin/skills/game-update-steps/SKILL.md). If you can read neither, the steps below are enough. Ask the maintainer before you publish anything.

Work in the primary checkout, because only it has the exports, the decompiled code and the databases. Run `uv run compendium` commands in `build-pipeline/` and all others at the repository root. Commit each finished part in the order that [commits.md](references/commits.md) gives, because the Git hooks depend on it.

## 1. Keep the old version and install the new one

A Discord message from the Creator Dashboard announces each new version. Find out the target version, its changelog and whether the world map changed.

Before Steam replaces the game, save the old version:

- Run `diffodil keep`. It saves the server code of the installed build in Diffodil's own folder on this computer, where `diffodil check` finds it.
- Copy the game's folder without saves and mods. On the maintainer's Mac the copies are in `.local/game/client-<version>`.
- Run `uv run compendium save`. It saves the active export and `website/data/published.db`, the database of the published site, in `~/Documents/game-data/ancient-kingdoms/<Steam build>/`. Make sure that it names the published version and doesn't leave out the database. The export deletes older sessions, and the raw data of an old game version can't be exported again.

On the maintainer's Mac, `.local/game/VERSIONS.md` lists every kept version with its build number and its place. Add new copies there by hand.

Check the public Steam build for app 2241380 with the [SteamDB patch list](https://steamdb.info/app/2241380/patchnotes/). If it is unavailable, compare the installed Steam application manifest with the public branch in Steam's app info.

Then install the update:

```sh
dotnet run --project build-tool update
```

If the installed build stays behind, look at Steam's download queue and content log first. Let an active download finish. A stale client can report the old build as current. Try a normal Steam restart when that is safe. Ask before you stop unrelated processes in the bottle or change Steam's caches.

Confirm the target version in the running client, close the game, and decompile the new server code:

```sh
./scripts/update-server-scripts.sh
```

The script moves `server-scripts` to the new code and keeps one older version in `.decompiled/`. Its header describes the details. Decompiled code is evidence and never an input of the export.

Save the game files of the new version too. Its server code is saved by `diffodil check` in the next step, and its data after the export in step 3.

## 2. List what changed

Plan from the changes in the server code. The changelog leaves out details and combines unrelated changes.

### Compare the code

Run `diffodil check` before the export. It compares the server code of the installed build with the last finished one. It lists each changed member with the files that cite, patch or use it, and new fields that the exporter may have to read.

- `diffodil show <member>` prints one diff, `diffodil show --linked` all changes with a link and `diffodil show --not-linked` the others. `diffodil guide` explains the rest.
- Without an older build on this computer, name a kept copy of the game, such as `--from 27780548=.local/game/client-0.10.9.6`.
- It doesn't search `build-pipeline/curated/` or the skills, so search those for old names and numbers yourself.
- It lists the exported data as not checked until the new export is saved in step 3.
- Its `.diffodil/` folder holds game code and ignores itself in Git.

Read the diff for every game field that DataExporter uses and for every mechanic that the changelog names. Plan the next steps from the list, and mark what you have handled with `diffodil done <member>... --note "<what you did>"`.

### Check the citations

Run this before `citations sync`:

```sh
uv run compendium citations review
```

For each cited member that changed since the locked snapshot, it prints the code diff once and then every claim that cites it. Check each claim against the diff. After a sync the lock names the new build, so pass `--old-build <steam build id>` to see the same diffs again. `build-pipeline/src/compendium/commands/citations.py` explains the statuses and the other commands.

A check that passes shows that a member didn't change. It doesn't show that our text about it is right. When a diff touches a cited member, confirm that the member still holds the code that the claim describes. The check also can't tell that a patch made a claim false. It reports only `changed`. Record such a claim in the body of this step's commit, and fix it with its code in step 4.

Cite the member that holds the rule. When the member is long, name the expression in the claim, so that its next diff can be read against it.

### Check what is written by hand

No single command checks all of these:

- The order and the veteran levels in `website/src/lib/data/next-steps.ts` come from players. Review them when a patch adds a dungeon or changes how hard one is.
- The mercenary parties in `website/src/lib/data/choosing-mercenaries.ts` come from players too. Review them when a patch changes mercenaries.
- The races of each class are in `build-pipeline/curated/classes.json`. Run `uv run compendium classes check-races`, which compares them with the character creator and names each difference. A failure means that the patch added a class or changed which classes a race allows. Correct the file. The build reads it directly, so this needs no new export.
- The factions and reputation tiers are in `build-pipeline/curated/static_data.json`. Compare them with `UIFactions.cs` by hand, because no command checks them.

Run `uv run compendium citations sync` and commit this step before you change an exporter. A mechanic whose cited member is gone belongs in the same commit, because `citations sync` refuses a citation that names no member.

## 3. Read the game's data again

Start the installed game once, so that MelonLoader generates its assemblies. It has to do that again after every change of Unity or of the game's metadata. If the game or the loader fails, read [loader.md](references/loader.md#failures-after-an-engine-update) first, because no export can run until the loader works.

Then update the names that the mods compile against, and check the released mods:

```sh
dotnet run --project build-tool update-references
dotnet run --project build-tool check-mod website/static/mods/*.dll
```

`check-mod` names every game member and Harmony hook that the patch removed or changed, so you see which mod needs a fix before anyone starts it. It can't see an object that a mod looks up by its name in the game's interface, or a method that now does something else. `pnpm smoke:mod --character <name>` finds those in the running game and names each part of the mod that no longer works. Commit `lib/game` before the changes that need it.

When an exporter reads a changed field, update its model, the exporter, the pipeline's schema and the validation before you export. `build-tool/Commands/CommandCatalog.cs` lists the commands to build, deploy, launch and export.

Bring the private copy to the new version and export there, as [CONTRIBUTING.md](../../../CONTRIBUTING.md#run-the-game-in-a-private-copy) describes. Add `--screenshots` when the map changed. Deploying copies the Release DLLs but doesn't remove old ones. Before the first export, make sure that step 1 saved the data of the old version, because the export keeps only the new session and the one it replaced. Run `uv run compendium save` after each export. It replaces an earlier export of the same build. The published database is still the old one, so the command leaves it out.

Check the result:

- The manifest of the new session has to name the target version and build, the intended language and a complete export.
- Compare the digests of both exports. Then read the changed getters, also when the values are the same. `ScriptableSkill.GetEnergyCost`, for example, can change what a cast costs while the exported cost fields stay the same.

Run `diffodil check` again after the new export is saved. It then also compares the exported data of both builds and names the files that mention a changed entry, which `compendium changes` in step 4 doesn't do. It also checks the mods that you built under `mods/` against the assemblies that MelonLoader generated in the installed game.

## 4. Fix what is affected and look for new things

### Build and compare the data

If the map changed, run `uv run compendium tiles`. The check of the tiles must pass before they replace the old ones. Then run:

```sh
uv run compendium build
uv run compendium changes
```

`compendium build --check` names each world file that changed since the map screenshots. Compare the map with the game then, and capture it again or run `compendium tiles --accept-world`.

`compendium changes` compares the database with the published one. It first lists entries that are gone, lost pictures and columns that lost their values. Explain each of them, then run `compendium changes --accept`, because the deploy stops at a warning that nobody accepted. `compendium changes items` lists every change in one table.

Run `uv run compendium redactions check` and find out why something differs. Run `uv run compendium redactions sync` only after every new decision is explained.

### Correct the texts

For each line of the changelog, check which exports, guides, calculators, search results and popups depend on the change. Use [player-first writing](../player-first-writing/SKILL.md) for every text that players read.

- Fix each claim that you recorded in step 2, together with the code that carries it.
- Check worked examples and default assumptions against the new data. Remove old restrictions and warnings that no longer apply.
- Describe the game as it is now. Keep the costs of a failure and the exceptions that change a decision. If a new number alone leaves the wrong impression, change the words around it too.
- New data also breaks tests that assert on it. Treat each one as its own change.
- The website build regenerates `website/src/lib/generated/`, including the names of the stats from `stats.json` in the export. Read that diff. A renamed stat or a changed format reaches every page that names the stat, so check those pages before you commit it with the generated data.

### Review game bugs

Review each entry in `website/src/lib/data/game-bugs.ts` against the code diff and the new export. `compendium citations review` names the entries whose cited members changed. Set `review` to what you checked and whether it still supports the finding.

Change the observed version and Steam build only after you repeated the test in the game, on a scratch character in the scratch database. Mark unresolved cases, and qualify advice that depends on them.

Remove a bug that is confirmed as fixed together with its GameBugNote references and its pictures. Check the registry test, search, footer, links and pictures on the built site.

### Review boss tips, answers and the game's own guide

Read the Discord and Steam posts written since the last update, including new replies in older Steam threads. Check them against the game data for new boss tips, corrections of guides and questions that come up often. Set `TIPS_READ_UNTIL` in `website/src/lib/data/boss-tips.ts` to the day up to which you read, and only after you read them. Boss pages show that date to players, so leave it unchanged when you only checked the old tips against the new version.

Review the answers in `website/src/lib/data/faq.ts` whose sources changed. Answers repeat numbers from the guides, such as caps, prices and levels, so a changed guide often needs a changed answer too.

A patch can also edit the Adventurer's Guide in the game. `website/src/lib/data/game-guide/coverage.db.test.ts` names every article that is new, removed or edited since its section was reviewed. Update the section and its digest in `coverage.ts` together.

### When the patch adds a class

These places forget a new class without an error:

- `website/src/lib/utils/classes.ts`
- `website/src/lib/data/classes/guide.ts`
- the class count in `website/src/routes/classes/+page.svelte`
- the growth table in `website/src/routes/mechanics/experience/+page.svelte`
- any list for choosing a class that is written in the code

`classes check-races` and the exporter's sorting of skills do fail, but they don't cover these places.

### Prepare the releases

The install guide at `/mods/install` sends players to a MelonLoader build of our own. [Decide at every patch](references/loader.md#decide-at-every-patch) whether to keep, rebuild or delete it.

A mod needs a new release if its code or its texts changed since its last release tag, so that players don't keep old rules. Set its version and its list of changes as [CONTRIBUTING.md](../../../CONTRIBUTING.md#publish) describes. Name only changes that players can see.

## 5. Check the result

Run the tests of each part as you finish it, and follow the [contributor checks](../../../CONTRIBUTING.md#checks) for mechanics pages.

### Item sources and odds

Run `pnpm --filter website test item-sources.db source-coverage.db`. Review changes of the public gaps one item at a time against the export, including indirect offers and the chests that contain an item. Check the overview, detail text, search and metadata together. A missing path doesn't prove that an item was removed. Keep withheld information out of public links and counts.

Compare the odds of items, gathering resources and the map with the same tool and skill. Check conditional rewards apart from the chance per attempt, including blocked, zero and missing results.

Check changes to pack sizes, eligibility, carried grants, vendor offers, recipes and tooltip text against the dated Arrow observation. If a way to get the item changed, test that way on a scratch character in the scratch database. Record the build, inputs, price, change of the inventory and remaining packs. Keep the date of the last observation, and name every way that you didn't test.

### Version and final checks

1. Confirm that no claim recorded in step 2 is still false, and run `uv run compendium citations check`.
2. Mark the last changes with `diffodil done`, until nothing is open.
3. Set `COMPENDIUM_VERSION` in `website/src/lib/constants/version.ts` as the last commit, together with `diffodil.done.json`, so that the next patch is compared with this build. The constant names the version of the published data, and the citation lock names the code that the citations describe. The two differ from step 2 until here.
4. Run `pnpm check:release`. It tests the last commit and compares the game versions, so it needs the new constant.
5. Look at the changed pages in dark mode first, on desktop and phone, and then in light mode. Say whether you looked at the development server, the built site or the live site.

## 6. Show one card

Start the development server with `pnpm dev` and leave it running while the card is open. Write one entry for each page that shows a change:

- its full URL with scheme, host and port, because a bare path can't be opened from the card
- what is different there, with the old value where one existed
- the changelog line behind it
- the input to try where a calculator or an example shows the change

A change that reaches every item page gets one example item page. Below the entries, list only the changelog lines that no page shows, each with what you did about it in step 4, so that a wrong decision shows before the deploy. For example:

```markdown
Changed pages:
- http://127.0.0.1:5173/mechanics/combat#buffs-and-debuffs: Wisdom adds 180% instead of 200% to maximum Hit Points, and the calculator's default example now gives +114 Armor Class (0.10.6.3: "Reduced the Wisdom bonus to max health and AC buffs by 10%")
- http://127.0.0.1:5173/mechanics/world: new paragraph on how each extra player strengthens monsters and boss loot (0.10.6.2: "each additional player increases monster HP")

Not shown on a page:
- Carried by the export: Wurmslayer, stack sizes, Valaark nerfs
- Nothing: chat speech bubble, journal tab fix
```

Put the old and the new game version above the entries. Below them, add what changed in mods and what you couldn't check, such as a way to get an item that you didn't test in the game.

End with everything that gets published: the data, the push and the merge to `main`, each mod with its version, the MelonLoader build if it changes, and the website. Name the saved data of older versions that gets deleted after that. Say that a mod's draft release is published only if it passes its test in the game.

## 7. Publish and say that it is up to date

Publish in this order. [CONTRIBUTING.md](../../../CONTRIBUTING.md#publish) has the commands and explains what stops a deploy.

1. Run `pnpm release:data` and commit `website/published-data.json`. Anyone can download the data from then on. Then push, and let GitHub merge the pull request. The merge gives the commits new ids, so update the local `main` afterwards. The deploy needs its commit on GitHub's `main` with a passed "CI Success".
2. If there is a new MelonLoader build, [create its release](references/loader.md#publish-a-build) before the deploy.
3. Tag each changed mod on `main`, test its draft release in the game and publish it. Then sign the list of mods, as CONTRIBUTING.md describes, and push it. The next deploy offers the newest published release.
4. Run `pnpm cf-deploy`. It publishes the data, the pages and the new version together.
5. Open the changed pages, the downloads and the home page on the live site. The banner on the home page has to name the new version and no newer one.

Run `uv run compendium save` again, so that the published database of the new version is saved beside its export.

Two versions stay in `~/Documents/game-data/ancient-kingdoms/`, the new one and the one that was published before it. Delete older ones there only when you have checked the new version on the live site, `diffodil done` has no open changes left, and nothing in the repository names the old build as a source.

Keep the older copies of the game's folder. The export and `update-server-scripts.sh` delete by themselves what they no longer need.

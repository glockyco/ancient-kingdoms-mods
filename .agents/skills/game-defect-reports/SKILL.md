---
name: game-defect-reports
description: Reproduce, record, and prepare a report for a defect in the Ancient Kingdoms game itself. Use when game behaviour contradicts its own code or interface, when a runtime measurement disagrees with the decompiled source, when a stat or save value changes without a player action, when recording a defect for the developer, or when deciding whether a surprising observation is a game defect or a repository defect.
---

# Game defect reports

## Boundary

Decide who owns the defect before you write anything.

| Observation | Owner | Action |
|---|---|---|
| The game contradicts its own code or interface | The game | Write a report in `website/src/lib/data/game-bugs.ts` |
| Published data disagrees with the game | This repository | Fix the exporter or the curated source |
| A tool misreads correct game behaviour | This repository | Fix the tool |

A repository defect never becomes a game report. When one observation exposes both, write the report and fix the repository defect in separate commits.

## Reproduce before you record

Treat a reading of the decompiled source as a hypothesis. A report needs an observation.

1. Read the source and state what you expect to see.
2. Point the game at a scratch database, so no run can reach player data. Use `game.useScratchDatabase` before the world opens. See `skill://hotrepl-runtime-inspection`.
3. Drive the game through its own commands. Prefer a `Cmd` handler over a field write, because a field write can produce a state the game cannot reach.
4. Record the value before the action, the action, and the value after it.
5. Repeat the sequence. A defect that appears once is an observation. A defect that repeats is evidence.
6. Confirm that the player save is unchanged. Compare its content hash against the hash from before the run.

A timing, a cadence, or any behaviour that needs a held state also needs a sampler inside the game. Use `.agents/skills/hotrepl-runtime-inspection/references/observing-behaviour.md`. A behaviour that only a client of a remote server shows needs the pair in `.agents/skills/hotrepl-runtime-inspection/references/client-and-server.md`.

State plainly which parts you observed and which parts you derived from source. Never present a derivation as a measurement.

## Instrumentation is not part of the defect

A reproduction often needs a state the player reaches by play, such as gold or a character level. Reaching that state through a command is instrumentation. Record the method and build in the commit. Keep instrumentation, hashes, session logs and private paths off the public page.

A defect claim must not depend on a value that only a tool can set. When the claim needs such a value, the state is not reachable and the report is wrong.

## Registry and links

Add an entry with a stable id to `website/src/lib/data/game-bugs.ts`. State the player impact and workaround first. Include repeatable unmodded steps, the expected result, the measured outcome and the game members that explain it. Preserve the observed version and Steam build separately from later reviews. Apply [player-first writing](../player-first-writing/SKILL.md) to the short note and report summary. Show material risk beside the decision, including the amount lost when known. Use the existing GameBugNote presentation for less urgent details. Keep reproduction steps in the linked report. Check that a player can act on the note without opening it. Check the report anchor, note links and search in the local preview. The game's developer reads an entry without this repository, so name the game members that cause the defect and don't link to repository files.

Review each frame for private details, chat, disallowed content under `redactions.toml` and embedded metadata. Give each approved WebP a unique filename and caption. Use `website/static/game-bugs/` because the pipeline replaces generated images. Run `pnpm --filter website test game-bugs` to check the asset inventory.

## Screenshots

A screenshot shows an interface defect that numbers cannot. Capture one for every defect a player can see.

Capture with the typed job `unity.screenshot.capture`. It waits for the end of the frame, includes the interface, and returns a PNG artifact with a Windows `path` and a `sha256`. Translate the path with `build-tool/Game/WinePath.cs:ToHost`, which maps `C:\` to `drive_c` under `WINE_PREFIX` from `Local.props`, then check the hash.

```sh
pnpm exec hotrepl run unity.screenshot.capture '{}' --json
```

A host built before HotRepl commit `5d36398` refuses with `Unity PNG encoding is not available in this runtime.` Redeploy it with `build-tool deploy-host --hotrepl-repo <HotRepl-repo>` from a checkout that contains that commit.

Capture the state before the action and the state after it. Capture a correct case beside the defect when the game handles a similar case correctly, because the contrast shows the intended behaviour.

Screenshots are about 2.5 MB each. Convert an image to WebP before you commit it, and commit only the images a report cites.

```sh
nix shell nixpkgs#libwebp --command cwebp -q 82 -resize 1400 0 in.png -o website/static/game-bugs/out.webp
```

## Mods and credibility

Separate the observed game behavior from the test environment.

- Cite with `File.cs:Member` where one member holds the cause, because Markdown line ranges are not verified; the developer can then confirm the defect by reading, without reproducing it.
- Give steps a player can follow with no mods installed.
- Record which commands and tools were used in the verification commit.
- Check that the game logic explains the result.
- Do not report a defect that only appears under Wine until you have separated the platform from the game.

## Do not exploit a defect

A defect found is recorded, not relied on as an intended rule.

A published page or exporter represents intended behaviour and names any defect that changes what the player sees.
Do not present a defect-dependent figure as a stable rule: a game fix can change it.

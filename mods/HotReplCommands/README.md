# HotReplCommands

Adds the HotRepl commands that `build-tool` and agents use to drive the game.

Not published as a download. `build-tool deploy` installs it with the other mods.

## Use

The [command reference](../../.agents/skills/hotrepl-runtime-inspection/references/commands.md) lists every command with its arguments.

Exports go to a new session under `DATA_EXPORT_PATH`, as [`exported-data/README.md`](../../exported-data/README.md) describes, and map screenshots to its `screenshots` folder. Zone shots go to `screenshots/zones` under the same folder, each named after its capture and content, with a `manifest.json` that lists them. The scratch database is `verification-scratch/game.dat`, next to the game's own database.

## Settings

None.

## Limits

`game.useScratchDatabase` refuses once the game has opened its database. Character creation, world entry, and capture change the game state.

## Requirements

MelonLoader and [FieldDefaultValueHookFix](../FieldDefaultValueHookFix/README.md).
The HotRepl host, installed by `build-tool deploy-host`.
[DataExporter](../DataExporter/README.md) and [MapScreenshotter](../MapScreenshotter/README.md) in the game.
[Pocket Compendium](../PocketCompendium/README.md) only for `pocketCompendium.status`.

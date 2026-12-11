# Proposal

## Why

Every Unity update of Ancient Kingdoms (6000.5, 6000.6 in October, 6000.7 on 2026-12-11) has broken MelonLoader for players until a fixed build was out and they reinstalled it by hand. Depending on the cause, the start shows an "INTERNAL FAILURE!" box and runs without mods, hangs because Cpp2IL waits for Enter in a hidden console, or crashes. Pocket Compendium's updater already runs before MelonLoader generates the game's assemblies, so it can keep the start working and install our fixes itself.

## What Changes

- Before generation, the updater checks whether the installed MelonLoader build supports the game's IL2CPP metadata and Unity version. When it does not, or when the previous start's generation for the same game build failed, the game starts without mods and the player sees one plain message per game build instead of a failure box or a hang.
- The updater builds MelonLoader's Unity dependency archive from the Unity files every install carries in `server/server_Data/Managed`, so a missing upstream release no longer stops generation. Generation runs offline, so the MelonLoader web API can no longer swap Cpp2IL or the deobfuscation inputs.
- Our Cpp2IL build exits with an error instead of waiting for Enter.
- The signed mod list names our MelonLoader build. With "Install updates for me", the updater installs a newer build: files MelonLoader loads after plugins apply in the same start, and the rest apply at the next start.
- If two starts in a row end before the player enters the world, the next start runs without mods and says so. Holding Shift while the game starts skips mods once.
- "Install updates for me" covers Pocket Compendium and our MelonLoader build, and its help says so.
- The MelonLoader zip carries the updater, so the start-up protection reaches players who reinstall the zip without Pocket Compendium. Without an answer to the update question it still contacts nothing.
- A scheduled CI job reports a new public game build, so a loader fix can start the same day.

## Capabilities

### New Capabilities

- `mod-loader-startup`: what a start does when the installed MelonLoader build cannot load mods for the game's current build, including the Unity dependency archive, the message, safe mode and skipping mods on demand.

### Modified Capabilities

- `mod-updates`: automatic installs also cover our MelonLoader build, the answer's help text changes, and Pocket Compendium writes the updater code only when its copy is newer.
- `player-mods`: the MelonLoader zip carries the updater and its code.

## Impact

- Code: `mods/PocketCompendiumUpdater` (the plugin also looks for update code beside MelonLoader), `mods/PocketCompendiumUpdateCore` (start-up checks, archive building, loader installs, safe mode), `mods/Shared/Updates` (mod list entry for the loader build), `mods/PocketCompendium/Core/Updates` (help text, writing newer code only, clearing the safe-mode marker), the Cpp2IL patch set, the MelonLoader zip build, the website's signed mod list, `.github/workflows`.
- Dependencies: relies on MelonLoader 0.7.3 internals through reflection (`Core._success`, the generator's `Config.cfg`), pinned to that version.
- Documentation: `mods/INSTALL.md` (Shift and safe mode), the updater READMEs, `.agent/skills/update-game-version/SKILL.md` (publishing a loader build).

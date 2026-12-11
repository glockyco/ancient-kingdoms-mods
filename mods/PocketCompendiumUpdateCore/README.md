# PocketCompendiumUpdateCore

The update code that [PocketCompendiumUpdater](../PocketCompendiumUpdater/README.md) loads before MelonLoader loads mods. With "Install updates for me", it downloads the website's mod list, accepts it only when its signature verifies against the release key in `mods/Shared/Updates/release-key.txt`, downloads a higher version of Pocket Compendium, and moves it over `Mods/PocketCompendium.dll` so the game loads it in that start. It waits for the download at most 10 seconds and otherwise puts it in place at the next start. It also moves a version the player downloaded with Install.

Pocket Compendium embeds this DLL and writes it to `UserData/PocketCompendium/Updates/` when its copy has a higher assembly version than both installed copies, the one written earlier and the one the MelonLoader zip carries in `MelonLoader/PocketCompendium/`. The plugin runs the higher of the two, so raise `<Version>` in `PocketCompendiumUpdateCore.csproj` with every change. The logic it shares with Pocket Compendium lives in `mods/Shared/Updates/`.

A build with `-p:UpdateTest=true -p:UpdateKeyFile=<public key file>` verifies with a test key and reads the website's address from `POCKET_COMPENDIUM_TEST_SITE`, for tests against a local server.

## Start-up checks

Before MelonLoader generates the game's assemblies, `StartupGuard` decides whether the start loads mods. When it doesn't, it sets MelonLoader's private `Core._success` to false, so MelonLoader skips generation and mods and the game starts as without MelonLoader. The checks run only on MelonLoader 0.7.3, the version whose internals `mods/Shared/LoaderStartup/MelonLoaderInternals.cs` names.

A start runs without mods when:

- The player holds Shift. The next start loads mods again.
- The loader build doesn't list the game's IL2CPP metadata version and Unity version. `MelonLoader/PocketCompendium/loader.json` in the MelonLoader zip declares the build number and what it supports. Without the file, the build counts as build 0, which supports Unity 6000.7 only.
- Generation for the same game build, loader build and mods ended without saving its result at two starts in a row.
- Two starts in a row with mods closed before the player entered the world or quit. Mods then stay off until the game, the loader build or a DLL in `Mods` changes.

The last two reasons and an unsupported build show a dialog before the game window, once per game build and loader build. The texts are in `mods/Shared/LoaderStartup/StartupDialogs.cs`.

When mods load, the guard keeps the generator offline, so it never contacts MelonLoader's web API or GitHub. When MelonLoader needs Unity files for a Unity version it hasn't set up, the guard builds `UnityDependencies_<version>.zip` from the game's `server/server_Data/Managed` folder, which ships the same Unity version. When the server folder has another version, the start runs without mods.

The guard keeps its state in `UserData/PocketCompendium/Updates/startup.json`: the start in progress, failures in a row, safe mode and the dialogs shown. Delete the file to forget them.

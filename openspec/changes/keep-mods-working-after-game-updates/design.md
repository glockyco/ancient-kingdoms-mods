# Design

## Context

Evidence for MelonLoader 0.7.3's start-up is in `.local/research/2026-12-11-loader-resilience/melonloader-startup.md`, with file and line citations. The facts the design rests on:

- Plugins and their `OnPreInitialization` run in `Core.Initialize`. `Core.Start` runs later, calls the assembly generator only while the private static `Core._success` is true, and returns before mods load when it is false. `BootstrapInterop.Start` ignores that result, so the game keeps running without mods.
- The generator regenerates when the SHA-512 of `GameAssembly.dll` differs from `GameAssemblyHash` in `MelonLoader/Dependencies/Il2CppAssemblyGenerator/Config.cfg`. It saves the hash only after success.
- Unity dependencies come from `UnityDependencies_<version>.zip` in that folder. The download is skipped when the zip exists. Setup runs only when the saved `UnityVersion` differs.
- Only download and processing failures show the "INTERNAL FAILURE!" box. Cpp2IL runs with no timeout, and on metadata it cannot read it waits on `Console.ReadLine`.
- `MelonLoader.dll`, `Il2CppInterop.Runtime`, `Il2CppInterop.Generator`, `Il2CppInterop.Common` and `Il2CppInterop.HarmonySupport` are loaded before `OnPreInitialization`. The generator module `Il2CppAssemblyGenerator.dll` loads after it, and Cpp2IL runs as a child process.
- `PocketCompendiumUpdater.dll` 1.0.0 loads `UserData/PocketCompendium/Updates/PocketCompendium.UpdateCore.dll` as bytes and calls `Startup.Start` in `OnPreInitialization` and `Startup.BeforeMods` in `OnPreModsLoaded`. Pocket Compendium writes the plugin only when it is missing.

## Goals / Non-Goals

**Goals:**
- Every start reaches the start screen whatever the game update did to the loader.
- Players with "Install updates for me" get loader fixes without reinstalling the zip.

**Non-Goals:**
- Updating MelonLoader versions past 0.7.3. A new upstream version needs its own change, because the reflection below is pinned to 0.7.3.
- Shipping generated assemblies. They are derived from the game's code.
- Protecting starts on hosts other than Windows, CrossOver and Proton.

## Decisions

### All start-up checks run in the update code's `Start`

`Startup.Start` runs in `OnPreInitialization`, before `Core.Start`. It decides whether this start loads mods. When it does not, it sets `Core._success` to false through reflection, so `PreSetup` skips the generator and `Core.Start` returns before mods load. The 1.0.0 plugin already calls `Start`, so players who never reinstall the zip get the protection with the update code Pocket Compendium 1.6.5 writes.

Alternatives: forking MelonLoader to add a supported switch would need every player to reinstall the zip before it helps, and would make each later MelonLoader version a merge. Harmony patches on `MelonLoader.dll` are blocked by its `PatchShield`. `[loader] disable` in `Loader.cfg` acts only at the next start and also disables the updater.

The reflection finds `Core._success` and the internal setter of `LoaderConfig.Current.UnityEngine.ForceOfflineGeneration` by name and checks that MelonLoader's version is 0.7.3. On any other version the update code does nothing at start-up, so a newer MelonLoader keeps its own behaviour.

### Support is declared by the loader build

The zip carries `MelonLoader/PocketCompendium/loader.json` with the build number and the supported metadata versions and Unity major-minor versions. The update code reads the metadata version from the header of `ancientkingdoms_Data/il2cpp_data/Metadata/global-metadata.dat` and the Unity version from the header of `ancientkingdoms_Data/globalgamemanagers`. A build without the file counts as build 0, the 6000.7 zip, and supports metadata 112 and Unity 6000.7 only.

Alternative: trying generation and reacting to its failure. That costs a minute or a hang at every start, and the plugin gets no call after a failed generation.

### A failed generation is detected at the next start

Before letting mods load, the update code records the start in `startup.json` in `UserData/PocketCompendium/Updates`, with the game hash, the loader build, the Mods folder's fingerprint and whether the start generates. When the next start finds that record, the start ended before the world or a quit. If it generated and `Config.cfg` still holds another hash, the generation failed. Otherwise the game closed. Two failed generations in a row with the same setup turn mods off as for an unsupported version, so one generation the player closed while it ran does not.

### The Unity archive is built from the server folder

When `Config.cfg` names a different `UnityVersion` than the game's and no `UnityDependencies_<version>.zip` exists, the update code reads the Unity version from `server/server_Data/globalgamemanagers`, and when it matches the game's, zips the engine assemblies of `server/server_Data/Managed` (`UnityEngine.dll`, `UnityEngine.*Module.dll` and `Unity.Scripting.dll`) under the name MelonLoader looks for. The generator then extracts it as if it had downloaded it. The server folder ships ten modules more than LavaGang's 6000.6 archive. Generation with them finished, and the world loaded with all mods. When mods load, the update code also sets `ForceOfflineGeneration` in MelonLoader's loaded configuration, so the web API cannot replace Cpp2IL or add a deobfuscation map that this game does not need, and the player's `Loader.cfg` stays as it is.

Alternative: shipping the archive in the zip. It is derived from Unity's assemblies, grows the zip by every Unity version, and would still miss the first days after an update.

### Loader updates

`loader/release.json` names the published zip: its build number, its GitHub release address, its size and SHA-256, and its supported versions. `build-tool package-loader --release <tag>` writes it from the zip it built, and `publish-mods` turns it into an entry of the signed mod list with `id` `melonloader`. That entry keeps every field a mod's entry has, because Pocket Compendium 1.6.4 and older read them from every entry. The install guide links the same address, so the guide and the updater name one file.

With "Install updates for me", the update code downloads a listed build that is newer than the one `loader.json` names, verifies it against the list's SHA-256 and keeps it in `UserData/PocketCompendium/Updates/loader`. Installing compares each file of the zip with the installed one and leaves out `Config.cfg`, `README.txt` and `Source/`. It writes files MelonLoader loads after plugins (`Dependencies/Il2CppAssemblyGenerator/**`, `MelonLoader/PocketCompendium/**`, `Mods/**`) in place, so a Cpp2IL fix applies in the same start. It renames every other changed file to `<name>.old`, writes the new file under the old name and deletes the `.old` files at the next start. When a rename fails, it stages the rest in `UserData/PocketCompendium/Updates/loader/pending` and starts a detached `cmd.exe` script that retries the rename every two seconds, which succeeds once the game has closed, and then moves the staged file into place. `loader.json` is written last, or handed to the script, so the installed build number never runs ahead of its files. When a file under `MelonLoader` outside `MelonLoader/PocketCompendium` changed, the update code clears `GameAssemblyHash`, so the next generation uses the new loader. When a loaded file changed, the start runs without mods and says "Pocket Compendium updated MelonLoader. The game starts without mods this time. Start it again to load them."

Within the 10-second wait, a loader download takes priority over a Pocket Compendium download, because without the loader no Pocket Compendium version loads. `Start` waits for the list and the loader download, and `BeforeMods` waits for the rest of the same 10 seconds. A loader download that outlasts the wait installs at the next start.

Measured on 2026-12-11. Windows 10 22H2 (19045) with .NET 6.0.36: a managed assembly loaded with `AssemblyLoadContext.LoadFromAssemblyPath` and a native DLL loaded with `LoadLibrary` could both be renamed and written anew while loaded. A file held without delete sharing could not be renamed, and the script moved its new copy in after the holder released it, then deleted itself and the `.old` file. CrossOver 26.3: the update code installed a build that changed only Cpp2IL and loaded mods in the same start, and a build that changed `Il2CppInterop.Runtime.dll` renamed it, showed the restart dialog, and loaded mods at the next start. Windows 11 and Steam Deck were not measured.

### The update code can come from the zip

The plugin's 2.0.0 stub loads the higher version of `UserData/PocketCompendium/Updates/PocketCompendium.UpdateCore.dll` and `MelonLoader/PocketCompendium/PocketCompendium.UpdateCore.dll`. Reinstalling the zip replaces the MelonLoader folder whole, so the zip's copy never overwrites a player's settings. Pocket Compendium writes its copy to `UserData` only when it is newer than both. The stub keeps the 1.0.0 contract: the type `PocketCompendium.UpdateCore.Startup` with `Start` and `BeforeMods`.

The zip carries the stub as `Plugins/PocketCompendiumUpdater.dll`. Without an answer in `settings.json`, the update code contacts nothing, so a zip-only install meets the mod-updates consent requirement.

### Safe mode and Shift

Each start with mods is recorded as above. The record is cleared when the player enters the world and when the game quits, through MelonLoader's scene and quit events, so it works without Pocket Compendium. When two starts in a row with the same setup ended otherwise, `Start` records the setup, turns mods off and shows the dialog, and keeps them off until the game, the loader build or a DLL in `Mods` changes, because a mod update can fix the crash as well. Shift is read with `GetAsyncKeyState(VK_SHIFT)` in `Start`. A Shift start is not recorded.

### Dialogs

The update code shows dialogs with `user32` `MessageBoxW` and no owner window, as MelonLoader's own failure box does. `startup.json` records the game hash, loader build and reason of each dialog shown, and keeps only those for the current game hash.

### Cpp2IL

A patch in our Cpp2IL set removes every `Console.ReadLine` from `Program.Main`, so each failure returns its exit code.

### Build canary

A scheduled GitHub Actions job reads the public branch's build id of app 2241380 from Steam's public app info and opens an issue when it differs from the build the repository last exported. It needs no Steam login.

## Risks / Trade-offs

- [Reflection on `Core._success` breaks silently on another MelonLoader version] → the version check above, and a test that loads MelonLoader 0.7.3 and finds the field.
- [Renaming a loaded DLL fails on Windows] → the detached `cmd.exe` fallback. Windows 10 and CrossOver behave as the measurement above records. Windows 11 and Steam Deck are not measured yet.
- [A wrong `loader.json` turns mods off for players whose build would have worked] → the release check compares `loader.json` with the metadata and Unity versions the build was tested on.
- [Safe mode triggers after two power cuts] → mods come back with the next game or loader update. The dialog says so.
- [The server folder disappears from a future game build] → the start falls back to a missing archive, which the support check reports as unsupported.

## Migration Plan

1. Ship Cpp2IL's patch, the 2.0.0 stub, the update code and `loader.json` in a new zip, and Pocket Compendium 1.6.5 with the same update code.
2. Players of 1.6.4 with "Install updates for me" get 1.6.5 and its update code at their next start, and the protection from the start after.
3. Ship the first loader build through the mod list only after the rename measurement. `loader/release.json` names the published 6000.7 zip as build 0 until then, which no install is older than.

Rollback: point `loader/release.json` back at the earlier release, so installs that have not taken the faulty build stop receiving it, and publish a fixed build with a higher number for those that have. The start-up checks stay, because they only turn mods off when they could not load.

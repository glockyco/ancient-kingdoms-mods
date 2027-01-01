# The MelonLoader build

The website's install guide, `/mods/install`, sends players to a fixed MelonLoader build. It is a GitHub release of this repository, because official MelonLoader can't load the game's current Unity version.

## Decide at every patch

- If an official MelonLoader release loads the game, change `mods/INSTALL.md` and the download in the install guide to a plain instruction to install MelonLoader, and delete our release with `gh release delete <tag> --cleanup-tag`. Delete it only after the deploy, because the live site links to it until then. `publish-mods`, `website/scripts/deploy.mjs` and `scripts/update-game-copy.sh` read `loader/release.json`, so change them in the same update.
- If the installed loader still loads the game without changes, keep the release, also after a Unity update. The update code builds the Unity files from the game's server folder, and the first start regenerates the game's assemblies. Rebuild the release only when the published FieldDefaultValueHookFix changed or `loader/loader.json` must list the game's new metadata or Unity version.
- If the installed loader needed a change to load the game, rebuild the release from the loader that works locally. Otherwise delete it after the deploy too, and change `mods/INSTALL.md`, the download in the install guide and the readers of `loader/release.json`.

Name a new or deleted release on the card of step 6.

## What the build contains

`loader/` holds what the release adds to the working loader:

- `loader.json` names the build number, the Cpp2IL version, and the IL2CPP metadata and Unity versions that the build loads mods for.
- `README.txt` is the template of the file in the zip.
- `Source/` has the Cpp2IL patches and the licences.

Cpp2IL is built from commit b5ad444 with the patches in `loader/Source/Cpp2IL-patches/`, applied in order. Keep patch 0002 in every rebuild. It removes every `Console.ReadLine` from `Program.Main`. MelonLoader runs Cpp2IL with a hidden console of its own, so on Windows nobody can answer its Enter prompt, and after an error the game's start waits until Cpp2IL is ended. CrossOver doesn't show this wait, so test the failure path on Windows.

When the loader changes:

1. Add the patch to `loader/Source/` and update `loader/Source/README.txt`.
2. Raise the build number in `loader.json`.
3. List exactly the metadata and Unity versions that the build was tested on, because the update code turns mods off for anything else.

## Rebuild and test

Run `dotnet run --project build-tool -- package-loader`. It does the following:

- It takes `version.dll` and `MelonLoader/` from the game install and leaves out everything that comes from the game's code or Unity's assemblies.
- It resets `Config.cfg`, so that the first start regenerates the assemblies.
- It adds the updater plugin and the update code, both built in Release, and `Mods/FieldDefaultValueHookFix.dll` from `website/static/mods/`.
- It writes `README.txt` from `mods/INSTALL.md`.
- It refuses a `loader.json` that doesn't list the install's metadata and Unity versions.

Test the zip in the game install with the original files moved aside. Check the regeneration, the main menu and entering a world on the scratch database.

Then run `python3 loader/test-update.py <zip>`, which updates a copy of the game from the version that players have now. An update keeps files such as `Config.cfg` that a fresh install replaces, so a zip that works on its own can still leave updated players without mods.

## Publish a build

1. Run `package-loader` again with `--release melonloader-build-<build number>`. It records the address, size and SHA-256 of the zip in `loader/release.json`.
2. Commit `loader/release.json`.
3. Get the yes on the card of step 6.
4. Create the release with `gh release create <tag> <zip>` after the merge and before the deploy.

The deploy's `publish-mods` lists the build in the signed mod list. The install guide then links it, and players with "Install updates for me" install it at their next start.

A build that changes files that MelonLoader loads before plugins takes those players one start without mods and a restart dialog. Such files are `MelonLoader/net6/`, `version.dll` and the updater plugin. A build that changes only Cpp2IL, the assembly generator or `loader.json` applies in the same start.

## Failures after an engine update

### A Unity dependency is missing

The update code of Pocket Compendium builds the archive of Unity files from `server/server_Data/Managed` when the server folder has the game's Unity version. If MelonLoader still reports a missing Unity dependency, the `[Pocket_Compendium_Updater]` lines in `MelonLoader/Latest.log` give the reason.

### The game crashes when it enters a world

If the crash is in `Class_GetFieldDefaultValue_Hook`, check the existing `FieldDefaultValueHookFix` against the new build. Don't add another fallback while it works.

### MelonLoader can't load the new Unity version

Cpp2IL reports an unsupported metadata version, or the log says `No Support Module Loaded!`. Set `debug_mode = true` in the game's `UserData/Loader.cfg` to log the exception of the support module, and restore it afterwards.

No export can run until the loader works, so look at the releases of MelonLoader, Cpp2IL and Il2CppInterop first. Use a loader that you patched yourself only after its class layout matches the il2cpp API in the running game, because a wrong offset corrupts data without a crash. [LayoutProbe.cs](../scripts/LayoutProbe.cs) runs that check, and its header says how to build it in.

### Types come from the previous build

Cpp2IL doesn't clear `MelonLoader/Dependencies/Il2CppAssemblyGenerator/Cpp2IL/cpp2il_out`. After an engine update, remove the files that are older than the last generation run. Otherwise the generation takes types from the assemblies of the previous build.

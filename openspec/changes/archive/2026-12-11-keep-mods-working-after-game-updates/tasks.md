# Tasks

## 1. Cpp2IL exits instead of waiting

- [x] 1.1 Add a patch to the Cpp2IL patch set that removes every `Console.ReadLine` from `Program.Main`, and verify that the patched Cpp2IL, given a metadata file with version 999, exits non-zero without input
- [x] 1.2 Record the patch in the update-game-version skill's Cpp2IL section and verify `pnpm check:docs` passes

## 2. Start-up checks in the update code

- [x] 2.1 Add `loader.json` to the MelonLoader zip build, which `build-tool package-loader` now makes, with the build number and supported metadata and Unity versions, and verify the zip for 6000.7 lists metadata 112 and Unity 6000.7
- [x] 2.2 Read the metadata version from `global-metadata.dat` and the Unity version from `globalgamemanagers`, decide whether the start loads mods, and set `Core._success` to false when it does not; verify with unit tests for supported, unsupported and missing `loader.json`, and with a test that finds `Core._success` in MelonLoader 0.7.3
- [x] 2.3 Record generation attempts and skip a start whose previous two generations for the same game hash, loader build and mods failed; verify with tests for failed, finished and changed-build cases
- [x] 2.4 Build `UnityDependencies_<version>.zip` from the engine assemblies in `server/server_Data/Managed`, and keep the generator offline; verify on the CrossOver install with no archive present that generation finishes, mods load and the world loads
- [x] 2.5 Show the dialogs with `MessageBoxW`, once per game hash and loader build, in the wording the mod-loader-startup spec gives for each update answer; verify each dialog in the running game on CrossOver
- [x] 2.6 Add safe mode and Shift: record starts in `Start`, clear the record in the update code at world entry and quit; verify with unit tests for the count and, in the running game, that two killed starts turn mods off and two quits from the start screen do not
- [x] 2.7 Document the start-up checks, files and dialogs in `mods/PocketCompendiumUpdateCore/README.md` and verify `pnpm check:docs` passes

## 3. The update code reaches every install

- [x] 3.1 Change the updater plugin to 2.0.0 so it loads the newer update code of the `UserData` and `MelonLoader/PocketCompendium` copies; verify with tests for each copy being newer and for a missing copy
- [x] 3.2 Make Pocket Compendium write its update code only when it is newer than both copies, and change the first answer's help to "Pocket Compendium and MelonLoader updates install while the game starts."; verify with tests of the version choice, and on the Updates page and the first-start question in the running game
- [x] 3.3 Add the plugin, the update code and `loader.json` to the MelonLoader zip; verify the built zip's listing and that a zip-only install without `settings.json` sends no request, by starting the game with the website unreachable and reading the log
- [x] 3.4 Update `mods/PocketCompendiumUpdater/README.md` and `mods/INSTALL.md` (Shift to skip mods once); run a persona reading trial of the changed install step, and verify `pnpm check:docs` passes

## 4. Loader updates

- [x] 4.1 Add the `melonloader` entry to the signed mod list with build number, address, SHA-256 and supported versions, keeping the fields Pocket Compendium 1.0.2 reads; verify the list builder's tests and that 1.6.4 still parses the list
- [x] 4.2 Download and verify a newer loader build with "Install updates for me" only, giving it priority within the 10-second wait; verify with tests against a local test site for each answer
- [x] 4.3 Install files loaded after plugins before generation, and loaded files by rename with the detached `cmd.exe` fallback; clear `GameAssemblyHash` after a runtime file changes; verify on CrossOver with a test build that changes Cpp2IL only and one that changes `Il2CppInterop.Runtime.dll`
- [x] 4.4 Measure rename and fallback on Windows and on a Wine host, and record the result in this change's design before the first loader build ships through the list. Windows 10 and CrossOver cover it, and Windows 11 and Steam Deck stay unmeasured
- [x] 4.5 Describe publishing a loader build in the update-game-version skill and verify `pnpm check:docs` passes

## 5. Build canary

- [x] 5.1 Add a scheduled workflow that compares the public build id of app 2241380 with the last exported build and opens or updates one issue when they differ; verify with a manual run against a stored older build id

## 6. Release

- [x] 6.1 Build the zip and Pocket Compendium 1.6.5, and verify on CrossOver: an unsupported metadata version starts without mods and shows the dialog once, a supported one loads mods, and an update from 1.6.4 with "Install updates for me" brings the protection
- [x] 6.2 Send the v112 Cpp2IL patch upstream and record the pull request's address in this file: https://github.com/SamboyCoding/Cpp2IL/pull/636

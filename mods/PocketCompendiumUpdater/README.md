# PocketCompendiumUpdater

The MelonLoader plugin that runs Pocket Compendium's update code before MelonLoader generates assemblies and loads mods. Players don't download it on its own. The MelonLoader zip carries it in `Plugins`, and Pocket Compendium writes it there when it is missing and the player chooses "Install updates for me" or clicks Install.

The plugin loads the update code in [PocketCompendiumUpdateCore](../PocketCompendiumUpdateCore/README.md) as bytes and runs it. Two copies can exist: `UserData/PocketCompendium/Updates/PocketCompendium.UpdateCore.dll`, which Pocket Compendium writes, and `MelonLoader/PocketCompendium/PocketCompendium.UpdateCore.dll`, which the zip carries. The plugin runs the one with the higher assembly version. Its own file stays locked while the game runs, so fixes reach players through the update code, and the plugin changes only when the contract with the update code changes: the type `PocketCompendium.UpdateCore.Startup` with `Start` and `BeforeMods`.

`build-tool deploy` leaves it out of `Mods`, where MelonLoader would load it as a mod.

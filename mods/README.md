# Ancient Kingdoms Mods

MelonLoader mods for Ancient Kingdoms players and for building the game's compendium. Two are published for players. The others are parts of them, gameplay mods without a download, or tools for the compendium.

## Player installation

[Mods for players](../README.md#mods-for-players) on the front page covers installation. Each published mod's README below covers its controls, settings, and limits.

## Published player mods

| Mod | What it does | Download |
| --- | --- | --- |
| [FieldDefaultValueHookFix](FieldDefaultValueHookFix/README.md) | Prevents the crash on world entry caused by an incorrect Il2CppInterop method lookup. The fixed MelonLoader already includes it. | [DLL](https://ancient-kingdoms.compendiums.org/mods/FieldDefaultValueHookFix.dll) |
| [PocketCompendium](PocketCompendium/README.md) | Quality-of-life features for Ancient Kingdoms: boss timers, buff reminders, monster info, gathering helpers and more. It includes everything BossTracker, BossSkillTracker, and BetterBestiary did, so delete those DLLs first. | [DLL](https://ancient-kingdoms.compendiums.org/mods/PocketCompendium.dll) |

## Parts of Pocket Compendium

Pocket Compendium carries these and writes them into the game itself, so players download only its DLL.

| Project | What it does |
| --- | --- |
| [PocketCompendiumUpdater](PocketCompendiumUpdater/README.md) | The plugin that runs the update code before MelonLoader loads mods. |
| [PocketCompendiumUpdateCore](PocketCompendiumUpdateCore/README.md) | Checks the signed mod list and installs a new version in the same start. |

## Gameplay mods kept out of downloads

| Mod | What it does |
| --- | --- |
| [MapEnhancer](MapEnhancer/README.md) | Clears the map's fog and shows monster marks. |
| [MapTeleporter](MapTeleporter/README.md) | Teleports to a point clicked on the map. |
| [Respawner](Respawner/README.md) | Respawns dead monsters and makes gathering spots ready early. |

## Pipeline and development mods

| Mod | What it does |
| --- | --- |
| [DataExporter](DataExporter/README.md) | Exports the game data and images. |
| [MapScreenshotter](MapScreenshotter/README.md) | Captures the world map as tiles. |
| [HotReplCommands](HotReplCommands/README.md) | Adds the HotRepl commands that drive the game. |
| [HierarchyLogger](HierarchyLogger/README.md) | Writes the World scene's hierarchy to a file. |

## Development

[CONTRIBUTING.md](../CONTRIBUTING.md) covers build requirements, deployment, and checks.

## License

MIT. See [LICENSE](../LICENSE).

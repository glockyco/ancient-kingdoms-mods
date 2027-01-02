# Ancient Kingdoms Compendium & Mods

A fan-made wiki, a world map and mods for [Ancient Kingdoms](https://store.steampowered.com/app/2241380/Ancient_Kingdoms/). You can look up what a monster drops, find it on the map, and see boss timers while you play.

[Open the compendium](https://ancient-kingdoms.compendiums.org) · [Steam Guide](https://steamcommunity.com/sharedfiles/filedetails/?id=3616580411) · [Project page](https://glockyco.com/projects/ancient-kingdoms/) · [Support on Ko-fi](https://ko-fi.com/wowmuch)

[![The compendium's home page, with its search and links to the map and the items](assets/compendium-home.webp)](https://ancient-kingdoms.compendiums.org)

## On the website

The [map](https://ancient-kingdoms.compendiums.org/map) shows monsters, NPCs, gathering spots, chests and more. Click a marker to see where a monster walks, when it respawns and what it drops.

![The world map with elites, fabled monsters, bosses, altars, and traps shown, and Urzak the Untamed selected with his patrol route, stats, and drops](assets/compendium-map.webp)

Every [item](https://ancient-kingdoms.compendiums.org/items), [monster](https://ancient-kingdoms.compendiums.org/monsters), [quest](https://ancient-kingdoms.compendiums.org/quests) and [class](https://ancient-kingdoms.compendiums.org/classes) has its own page. The [mechanics pages](https://ancient-kingdoms.compendiums.org/mechanics) explain the rules behind combat, spawns, mercenaries and more. If you don't know what to do next, try [Where to Go Next](https://ancient-kingdoms.compendiums.org/guides/where-to-go-next).

Some things are left out because the developers asked for it, and a few because players never see them in the game. [redactions.toml](redactions.toml) has the rules.

If you find a mistake, please [report it](https://ancient-kingdoms.compendiums.org/about#report).

## Mods for players

![The boss list in Twilight Forest, a respawn timer on Gukavep's spawn point, and arrows to four monsters off screen](assets/pocket-compendium-world.webp)

The [install guide](https://ancient-kingdoms.compendiums.org/mods/install) has the steps for Windows, for a Mac with CrossOver, and for Steam Deck or Linux. The mods need MelonLoader. The official version 0.7.5 doesn't work with the current game, so the guide links a fixed one.

| Mod | What it does | Download |
| --- | --- | --- |
| [FieldDefaultValueHookFix](mods/FieldDefaultValueHookFix/README.md) | Stops a crash when you enter the world. The fixed MelonLoader already includes it. | [DLL](https://ancient-kingdoms.compendiums.org/mods/FieldDefaultValueHookFix.dll) |
| [PocketCompendium](mods/PocketCompendium/README.md) | Shows boss timers, buff reminders, details about monsters, gathering spots and more. It replaces BossTracker, BossSkillTracker and BetterBestiary, so delete their DLLs from `Mods` first. | [DLL](https://ancient-kingdoms.compendiums.org/mods/PocketCompendium.dll) |

Click a mod for its controls and settings. The [mod catalogue](mods/README.md) also lists the mods that export the game's data and a few that have no download.

## How it works

```mermaid
flowchart LR
  game["Ancient Kingdoms<br/>with MelonLoader"] -->|build-tool export| exports["Exports<br/>exported-data/"]
  game -->|update-server-scripts.sh| scripts["Server scripts<br/>server-scripts/"]
  exports -->|compendium tiles, build| data[("Database and assets<br/>website/data/, website/static/")]
  data -->|pnpm build| site["Site<br/>SvelteKit and deck.gl"]
  scripts -.->|cited by mechanics| site
  site -->|pnpm cf-deploy| host["Cloudflare<br/>Worker and static assets"]
```

A mod exports the data from the running game. The pipeline makes the database and the map from it, and the website is built from those. `pnpm cf-deploy` lets GitHub build and publish the website with the mods.

## Development

Start with [CONTRIBUTING.md](CONTRIBUTING.md). You can build the website without the game, because its data is a separate download. To export new data, you need a Mac with the game in CrossOver. [ARCHITECTURE.md](ARCHITECTURE.md) explains how the parts fit together.

## License

MIT. See [LICENSE](LICENSE).

This is a fan project and isn't affiliated with Ancient Pixels. The names, artwork and other assets of Ancient Kingdoms belong to their owners.

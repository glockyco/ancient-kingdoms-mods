# Add a "where to go next" guide

## Why

"I finished this dungeon, where next?" is the question players ask most that no page answers. The Discord questions from January 2025 to November 2026 hold 301 about progression, in 22 of 23 months. Players answer each other, and the experienced ones agree on the order. The game's data can't give it: Winterforge lists levels 12 to 57 and Krom Razz 33 to 54, which says nothing about veteran levels.

## What changes

A page at `/guides/where-to-go-next` with one step per stage from level 30 to Old Valorath. Each step names the veteran levels at which players usually manage it, the dungeons and bosses in the order they become doable, what the entrance needs, and what to be ready for. Every name links to its page.

| Step | Usual level | Where | Needs |
| --- | --- | --- | --- |
| 1 | 30 to 40 | Lizardmen's Den, Trolls Cave, Black Ice Deep | |
| 2 | 40 to 50 | Twisted Haunt, Skarr's Lair | Ornate Key |
| 3 | Veteran 0 to 10 | Krom Razz, the easy fabled bosses (Archivist Phaendar, Ancient Spirit) | |
| 4 | Veteran 10 to 20 | Sunken Temple up to Thalassor, Ancient Cyclops, Pyroth, Nyxarion | |
| 5 | Veteran 20 to 50 | Thalassor, Avatar of Water, the catacombs' fabled bosses, Scaled Sanctum, Spirit of the Forest, Urzak, Druvina, Captain Kragek | |
| 6 | Veteran 50 to 100 | The rest of Vault of the Vanished and Winterforge | Vault keys |
| 7 | Veteran 100 and up | Molten Sanctuary | 500 Fire Resist for everyone |
| 8 | After Molten Sanctuary | Temple of Valaark, Avatar of War | Draconic Key, 500 Magic Resist for everyone |
| 9 | After Temple of Valaark | Old Valorath | Key to Old Valorath, total item level 5,000 |

The page says that the levels come from players and that gear, class and mercenaries shift them. It has no best route, no gear list and no experience per hour, because the Compendium doesn't keep such rankings current.

The FAQ gets the question "Where do I go next?" with a link. Search finds the page by the words players use, including WF, VoV, MS, ToV and OV. The footer links to it.

## Out of scope

The mercenary guide is a change of its own. Boss tactics stay on the monsters' pages.

## Decisions

- Requirements come from the database when the page is built, so a patch that changes a key or a resistance changes the page or fails the build.
- The order and the veteran levels are written by hand in one data file, with the date and game version they were checked for. The update skill lists the page among the guides to review.
- A step gives a level range only where at least two experienced players name one. Molten Sanctuary and later have no upper number, because players report anything from 100 to 200.

## Evidence

Discord posts from April to November 2026 in `.local/research/2026-11-28-faq-corpus/`. The main ones are Faith on 2026-06-17 and 2026-05-28, Dune on 2026-04-16, 2026-05-01 and 2026-07-19, Axel on 2026-10-06, and the developer MarcTRS on 2026-09-01, who gives Molten Sanctuary, Temple of Valaark, Old Valorath as the intended order.

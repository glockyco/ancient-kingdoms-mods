# Add a "where to go next" guide

## Why

"I finished this dungeon, where next?" is the question players ask most that no page answers. The Discord questions from January 2025 to November 2026 hold 301 about progression, in 22 of 23 months. Players answer each other, and the experienced ones agree on the order. The game's data can't give it: Winterforge lists levels 12 to 57 and Krom Razz 33 to 54, which says nothing about veteran levels.

## What changes

A page at `/guides/where-to-go-next` with one step per stage from level 1 to Old Valorath. Each step names the veteran levels at which players usually manage it, the dungeons and bosses in the order they become doable, what the entrance needs, and what to be ready for. Every name links to its page.

The steps are in `website/src/lib/data/next-steps.ts`. Until about level 40 they follow the main quest: each city's first dungeon, Despair and the Lizardmen's Den, Black Ice Deep and Trolls Cave. After that they follow the order players agree on. Steps that the main quest leads through link its quests with the people who give them.

The page says that the levels come from players and that gear, class and mercenaries shift them. It has no best route, no gear list and no experience per hour, because the Compendium doesn't keep such rankings current.

The FAQ gets the question "Where do I go next?" with a link. Search finds the page by the words players use, including WF, VoV, MS, ToV and OV. The footer links to it.

## Out of scope

The mercenary guide is a change of its own. Boss tactics stay on the monsters' pages.

## Decisions

- Requirements come from the database when the page is built, so a patch that changes a key or a resistance changes the page or fails the build.
- The order and the veteran levels are written by hand in one data file, with the date and game version they were checked for. The update skill lists the page among the guides to review.
- A step gives a level range only where at least two experienced players name one. Molten Sanctuary and later have no upper number, because players report anything from 100 to 200.

## Evidence

Discord posts from April to November 2026 in `.local/research/2026-11-28-faq-corpus/`. The main ones are Faith on 2026-06-17 and 2026-05-28, Dune on 2026-04-16, 2026-05-01 and 2026-07-19, Axel on 2026-10-06, and the developer MarcTRS on 2026-09-01, who gives Molten Sanctuary, Temple of Valaark, Old Valorath as the intended order. For the levels before 40, Dune wrote on 2026-04-27 and 2026-04-28 that the main quest takes players through the dungeons of their level until 40 to 45, and that every city has a chain for levels 1 to 10 with similar rewards. Notes with one or two sources are the right side of the Lizardmen's Den (Jean Badou, 2026-11-24), Trolls Cave until about 40 (Dino and rukashu, November 2026) and King Thrym before Morwyn (Axel, 2026-08-08, tmaysn, 2026-10-22).

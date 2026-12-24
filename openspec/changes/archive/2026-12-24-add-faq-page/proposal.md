# Add an FAQ page

## Why

Players ask the same questions on the game's Discord every month. Sorting 5,306 questions from January 2025 to November 2026 gave 173 groups. The Compendium answers many of the largest ones, but the answer sits in a section of a long page, and players still ask, sometimes after opening that page. A few have no answer on the site at all.

## What changes

A page at `/faq` with about 25 questions in the words players use. Each has an answer of one to three sentences and a link to the section or page with the details. Questions are grouped by topic and each has its own anchor, so a player can send a link to one answer.

The footer and the search palette lead to the page. Each question is a search result of its own, so typing the question finds the answer.

These questions come first. The number is how often players asked.

| Topic | Question | Asked | Details in |
| --- | --- | --- | --- |
| Combat | How do armor and resistances work? | 48 | Combat, Defense and Resistance |
| Combat | What does Accuracy do? | 32 | Combat |
| Combat | How does haste work, and is there a cap? | 25 | Combat, Haste |
| Combat | Which buffs stack? | 24 | Combat, Duration and Stacking |
| Combat | How does block work? | 16 | Combat, Defense |
| Monsters | Why won't a rare monster spawn, and what does its spawn chance mean? | 83 | Monster Spawns, Rare Spawns and Why a Boss Is Absent |
| Monsters | How long does a boss take to respawn? | 32 | The monster's page |
| Monsters | Do respawn timers run while the game is closed? | 30 | Monster Spawns, Boss Respawn Timers |
| Monsters | What does a Renewal Sage reset? | 30 | Monster Spawns, Renewal Sages |
| Monsters | How do I reach the fabled bosses? | 22 | The monster's page |
| Mercenaries | How many mercenaries can I have? | 28 | Mercenaries |
| Mercenaries | Can I tell mercenaries where to stand? | 25 | Mercenaries, Commands |
| Mercenaries | Do set bonuses and veteran levels count for mercenaries? | 22 | Mercenary Stats |
| Mercenaries | Do mercenaries use potions and food? | 20 | Mercenaries, Auto-Consume |
| Mercenaries | Do mercenaries keep their gear when I dismiss them? | 18 | Mercenaries |
| Mercenaries | How do I resurrect a mercenary? | 18 | Mercenaries, Resurrection |
| Items | Is this item useful, or can I sell it? | 45 | The item's page |
| Items | Where do I find this item? | 40 | The item's page |
| Items | How do molds work? | 20 | Crafting |
| Items | How do augments work? | 20 | Crafting |
| Items | How do Fatecharms work? | 16 | To be found or written |
| Character | How do I reset skills, veteran points and attributes? | 37 | Character |
| Character | What do I lose when I die? | 8 | Death |
| Worlds | Where are my characters saved, and does Steam Cloud sync them? | 22 | Answered on the page |
| Worlds | Can I take my character to a friend's world? | 18 | Answered on the page |

## Out of scope

- Where to go next, which mercenaries or build to choose, and how to beat a boss. These need judgment and get their own guide, drafted from the answers players give each other on Discord and checked against the game's data.
- Connection problems and hosting a server. The causes lie outside the game data and change with its online service, so the site could not keep the answers right. The game's Discord handles them.
- Changes to the linked pages, except a missing fact that an answer needs.

## Decisions

- An answer is short and complete, and the linked page holds the details. Repeating whole rules would give two texts to keep in step.
- An answer that states a number cites its source in the game code like every other guide, so the citation check reports it when a game update changes the code.
- Questions and answers live in one data file that the page, the search index and the sitemap read, like the known bugs.
- The page has no list of the newest or most viewed questions. It has one fixed order, with the most asked topics first.
- Questions are folded, because players come with one question and find it faster among 25 titles than between open answers. A link or search result opens its question.
- Each topic starts with a strip of a zone's scene, and each question has a small icon from the game. The scenes carry the look on their own, because larger emblems in front of them looked pasted on and covered the titles on phones.
- No structured data for search engines. Google shows FAQ results only for government and health sites, so it would bring players nothing.
- Discord supplies the questions. The answers come from the game's code and data, because players' answers are often outdated.

## Settled while building

- Steam Cloud syncs `game.dat`, which holds the characters. The Steam client's file list for the game contains nothing else, so the explored map and the skillbar stay on the computer. The developers say the same on Discord.
- A character is saved on its player's computer and sent to each world it joins, so it keeps its progress. A house bought online belongs to that server.
- Respawn timers stop while the game is off. The Monster Spawns page said that they keep running through server restarts, and now says what happens.

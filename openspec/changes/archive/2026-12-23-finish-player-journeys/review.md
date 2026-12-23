# Local verification for game 0.10.8.0

Branch `feat/player-journeys` starts at 22c76ad1. Changes are local pending review. No production or signature verification is implied.

## Player checks

- The Elven Kingdom page lists 105 monsters and 68 quests. The Alchemist Apprentice I grants 20 base reputation. Air Elemental increases standing with three factions and decreases Ancient Gods standing. Chest effects and Adventurer quests have separate tests. No ordinary quest in this export has offering NPCs from different factions.
- Elaris requires 15,000 Elven Kingdom reputation. The Herbalism plan for 21 Bellflowers shows 630g. Check the item, NPC and stock gates together. Items with stronger requirements retain those.
- At 0% Alchemy, a 90% budget for 19 Greater Potions of Healing takes 59 attempts. After seven Rose Essences on hand, the remaining need is 111. Visit the ingredient and go Back. At 30% the same goal takes 19 attempts and needs 31 more Rose Essences. The single merchant quote for the remaining ingredients is 2,500g before discounts. Check station links, harvest quantity, reset and the 37% Cooking link to Dragonbait Stew. Estimates hold skill constant.
- Search tests include first quest, how to fish, where to level, leveling and Rogue armor alongside exact names. Rebuild the compressed index for browser checks.
- Filter Sapphire to Abandoned Mines and enter 25 kills. Servant of Okmus and Earth Elemental show 63.96% and 5.39% respectively. The two rows keep their distinct spawn counts and intervals. Back restores the kill count. Goat Shank opens both Goat placements. Changing the selector restores all animals.
- Twilight Forest shows two starting offers with Rogue, level 5 and no prior quest selected. Back restores the controls. The list filter uses the starting NPC's zone. Quest history, season and standing still need checking on the detail page.
- Verified all 20 monster pages with only unpositioned spawns. Each links to Temple of Valaark with an explicit location caveat. Urzak retains its map action. Worldheart links to Dragonbait Stew and Valaark's mechanic.
- Shadowstrike rank 6 gives 350 Rage, 500% Attack Power and 30% AC bypass. Its example lives in Defense. At 390 px the first chapter moved from y=785 to y=275. At 1440 px it moved from y=565 to y=237. Checked touch and keyboard jumps.
- Level 20 with 100 XP leaves 6,010 XP. The level finder selects a regular monster with the most mapped points in each environment at that level. Counts exclude seasonal monsters, restricted spawn hours and respawn probabilities below 100%. They do not model access, difficulty, travel or XP per hour.
- Ashwing Backpack and two Cave Bags yield 50 slots. A second Ashwing is disabled. Nine Cave Bags yield 78 slots. Removing one re-enables the picker. Two bank tabs to four costs 3,000g. Switching the hiring calculator from Wizard to Rogue changes the displayed odds and cost before the class tables.

## Scope

Chromium with keyboard, pointer and emulated touch. Main viewport checks used 1440, 840 and 390 px in dark mode and 320 px in light mode. Selected layouts also checked at 1024 and 1920 px and light 390 px. Physical devices, production traffic, other engines and gameplay were not tested.

`pnpm check` passed. `pnpm test` passed 1,791 tests across 167 files. The local Cloudflare build validated 4,436 canonical pages and four aliases. All 112 preview checks passed on the build before the final Experience location examples. The final build at caa91de6 passed the same asset validation. A separate Chromium run on that build verified all 49 levels at 320, 390, 840 and 1440 px, including a zone visit and Back at each width. The database test checks real level 20 placements and coverage through level 49.

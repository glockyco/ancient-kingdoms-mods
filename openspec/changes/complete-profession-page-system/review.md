# Profession guide review for 0.10.8.0

The first four guides were reviewed through b797c9f8. These measurements describe the current export. Tests should use the current projection when checking inventory size.

| Guide | First section heading on phone | Phone screens | Desktop screens |
| --- | ---: | ---: | ---: |
| Mining | 563 px | 4.93 | 3.21 |
| Radiant Seeker | 485 px | 4.46 | 2.84 |
| Slayer | 537 px | 4.81 | 3.34 |
| Fishing | 459 px | 5.23 | 3.46 |

The table measures hydrated dark pages at 390 × 844 and 1440 × 900. Each header explains the payoff before the first section. Chromium covered both sizes in both themes, dark phones at 360 and 430 pixels wide, and both reference sizes in dark mode without JavaScript. No page overflowed horizontally. These are emulated viewports.

## Reading and interaction

Keep the payoff, controls, live results and labeled graph together. Preserve exact thresholds and distinguish an unavailable attempt from an attempt that can no longer raise skill. Give long selections room to wrap outside the native control. Use native disclosures for secondary inventories and verify keyboard scrolling within wide tables.

- Mining shows five pickaxes and five ores. Changing tools changes the available tiers. At full skill no ore grants skill. Reset restores the starter tool and zero skill.
- Radiant Seeker shows 6% Aether and 87.5% skill gain at the Fire Goblin starting value. At the cap Aether reaches 25% and skill gain stops.
- Slayer has 153 prerendered rows. Their first monster links match the complete database ID set. Hydration shows 20. Checked the Boss filter, search for the final target, 499 versus 500 credited kills, direct mastery entry, cap and reset.
- Fishing has 9 rods, 23 spots, 24 lower-tier item links, 7 trash items, 13 foods and 14 potions. The starter rod at zero skill gives 80% success and 52% skill gain per timely Tier I cast. The Tier II fixture gives 30% and 19.5%. Checked keyboard and touch navigation, native disclosures and arrow-key table scrolling with and without scripts.

## Verification

The focused suite passed 39 tests across nine files. The metadata test compares both database engines with the export. Project lint, checks, citations and build passed. The browser checks in website/scripts/check-preview.mjs cover the calculator defaults and interactions. Repeat visual review when changing the shared layout or curve.

## Remaining guides

Checked against the same export. Use the existing acquisition model and recipe definitions for sources and providers. The inventories are derived on read. Only Exploring and Lore Keeping use the exported completion denominator.

- Herbalism covers 19 plants and 396 placements. The 21 Twilight Forest Lily placements split into 1 fixed yield, 16 yielding 1–2, 3 yielding 1–3 and 1 yielding 1–4. Bellflower retains all four recipes, four quests and its seller. Checked focus, Escape, hover and direct links on touch.
- Hunter covers six targets. The slider reaches levels 3 and 51. All 12 loot pools give the Hunting bonus only to Uncommon and Magic meat in this export. The game checks quality above Common. Panther Loin goes from 10% to 20% at 20% Hunting and the chance of at least one Panther Hide stays at 7.84% per kill (two independent 4% rolls).
- Cooking has 40 recipes. Dragonbait Stew uses one Ember Prawn and one Firecoil Worm and identifies the Valaark interaction. Alchemy has 37 potion and nine elixir recipes, including resistance, movement speed and combat XP effects. Cold Resistance Potion needs two Frostheart and one Mossback Perch and gives +50 for ten minutes. Checked the unlock token and provider links. World providers belong to the exact recipe. Home capabilities carry no coordinates.
- Scroll Mastery separates ten craftable scrolls, four with no recipe and four repair tools. Checked rank 20, reset and the distinction between home and world providers.
- Adventuring lists 31 quests. Shadowhunter Skarr awards 500 gold and 180,000 XP. Checked the UTC queue day, the separate 24-hour character cooldown and vendor prices. All eight class slots give one Adventure Essence on every quest. The shared slot gives one rune.
- Treasure Hunter lists 140 monster sources for Random Map. Each of eight clues has a 12.5% share. The Red Scabbard quest supplies the ninth map. Its dig link opens Everfrost. The relic filter narrows 28 chest outcomes to seven and clears back to 28. The per-opening calculation keeps the chest reward limit and repeated rolls.
- Exploring counts 47 discoveries including five cities at 10 XP, ten wilderness areas at 25 XP and 32 dungeons at 150 XP. All 45 mapped areas have distinct links centered on their exported boundaries in the existing subZones layer. Fourteen transforms lie outside their bounds. Temple of Valaark and The Northern Halls of Valaark have no bounds. Both remain discoverable in the checklist. Checked filtering, reload and map navigation.
- Lore Keeping counts all 17 book items. Six drop directly, one comes from a quest and ten combine 36 components. Compared the expanded list with the acquisition projection, including 245 monster entries, the quest and 39 item map actions. The Vigil of Valaark pieces have no public geometry.
## Final browser review

On the local production build, all 13 guide URLs and the index returned 200 and had descriptions. Tested dark Chromium at 390×844 and 1440×900, both with and without JavaScript. No document overflow in 56 visits. The longest hydrated guide measured 5.76 phone screens (Treasure Hunter) and 3.70 desktop screens (Herbalism). The lowest first section heading was at 563 px on mobile. Clicked both directions between Fishing and Cooking, and between Herbalism and Alchemy. Also sampled the new guides at 360×800 in light mode and 768×1024 in dark mode during development.

The website suite passed 1,770 tests. Project checks, lint, citation validation and the production build passed.

## Combat, Inventory and guide openings

The mechanics index already omitted the old density warning. Combat now links directly to the hit sequence, starting formulas, mitigation and critical hits. The five stages preserve the 16 ordered steps and the worked example. All 18 attack and weapon rules remain visible as grouped definitions, with terms above values on narrow screens.

Inventory compares separate storage limits. The current six different 14-slot bags and three 12-slot bags add 120 slots to the base 24. The in-game cap on extra space is 121. The ten bank tabs provide 300 slots and the eight distinct chest sections provide 560. The bank planner charges only for new tabs. Going from two to four costs 3,000 gold and adds 60 slots. The complete price table is available without scripts.

Checked Chromium at 390×844, 840×900 and 1440×900 in dark mode and 320×740 in light mode. Verified both mechanics pages and all thirteen guides at phone and desktop sizes with scripts disabled as well. Tested direct fragments, repeated navigation to collapsed inventories, the Combat effect picker, keyboard scrolling, return links and the bank planner. Without scripts, native disclosures can be opened manually after following a link. The gathering guides share their step layout and Fishing shows each tier’s bite window.

## Hunting comparison

On the 0.10.8.0 export, six animals have twelve location and loot combinations. The database test compares every listed outcome with the acquisition calculation at 0%, 5%, 20%, 99% and 100% Hunting. Two 4% hide rolls give 7.84% for at least one. Dungeon fragments remain at 5%. The Temple of Valaark group has no published coordinates.

Chromium checks covered 320, 390, 840 and 1440 px, dark and light appearances, keyboard adjustments, reset, animal filtering, item hover and static HTML. The production preview linked Goat Shank and Hunter to the same two distinct placements in The Lone-lands. Desktop and phone checks opened the level 15 popup at 20% base chance. The monster page labels both groups and stacks their rates on narrow screens. Release acceptance remains separate.

## Exploring and Lore Keeping follow-up

Exploring lists all 47 discoveries with zone links, first-visit XP and optional bounds. The category buttons filter the list and show progress across the full checklist. Checks stay in the current tab. The map layer list is explicit, so discovery links must include both terrain and subzone outlines. Verified the first Vault floor visually on desktop and phone. Two Temple of Valaark areas still have no public bounds.

Lore Keeping uses the same bonus and source columns whether or not a map is available. The attribute filter includes every matching book, including multi-attribute titles. Verified that Wisdom finds five books. Opening all 17 books exposes the 39 map actions and 245 monster entries, with six additional links to the direct sources in the collapsed rows. The quest and component sources remain accessible without scripts.

Checked widths from 320 to 1440 CSS pixels in Chromium, including touch and keyboard disclosure, the map round trip, and returning from a book with the attribute filter and expanded row restored. The preview checks cover missing terrain layers and bonus alignment. Ran the affected browser cases against the local development server.

## Treasure Hunter and profession directory review

The Treasure Hunter calculator uses the selected relic's chance per chest. The average assumes every chest is opened at the selected skill. Random Map sources can be searched by monster or zone. Checked skill changes in half-point increments, relic selection, reset, filtering and map clues.

Lore Keeping shows the source portrait once for a direct drop. Expanding the row reveals its location and chance. Fishing rods, pickaxes, Alchemy quest starters and the Herbalism planner use the same character links. Mining distinguishes the four class variants of Journey into the Frozen Abyss. The station directories share zone, subzone and map placement.

Reviewed all 13 guides at desktop and phone widths in Chromium. Additional checks at 320, 840 and 1024 pixels covered narrow tables and wrapping. Opening Fishing spots from a direct link now expands the list on first load. The preview suite checks the Teleri Elder image, Mining variants and table cell widths at 320 pixels. Checked the affected browser cases on the local development server. Production verification remains separate.

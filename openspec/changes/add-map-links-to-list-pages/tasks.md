## 1. List Data and Entity Overviews

- [x] 1.1 Add mapped-position availability to monster and NPC overview loader rows (`website/src/routes/monsters/+page.server.ts`, `website/src/routes/npcs/+page.server.ts`) and their row types. Verify a positioned and an unpositioned row return distinct availability values.
- [x] 1.2 Add mapped-position availability to altar and gathering-resource overview loader rows (`website/src/routes/altars/+page.server.ts`, `website/src/routes/gather-items/+page.server.ts`) and their row types. Verify absent horizontal coordinates do not produce a map action.
- [x] 1.3 Add quest availability from mapped giver and turn-in NPCs to `website/src/routes/quests/+page.server.ts`; verify a turn-in-only quest is eligible and a quest without a mapped NPC is not.
- [x] 1.4 Add compact Map cells to all five overviews (`website/src/routes/{monsters,npcs,altars,gather-items,quests}/+page.svelte`). Verify every eligible row links to its own entity and ineligible rows show a non-link dash.

## 2. Profession and Zone Rows

- [x] 2.1 Add mapped-position availability to Hunter monsters and Herbalism plants in both profession loaders, then add compact actions to both target tables. Verify eligible targets link to the correct entity type and ineligible targets show a dash.
- [x] 2.2 Add compact location cells to the monster, altar, NPC, chest, and trap tables in `website/src/routes/zones/[id]/+page.svelte`. Use each row's coordinates from `+page.server.ts`; verify positioned rows link to their own entities and null-position rows show a dash.

## 3. Integration Verification

- [x] 3.1 Run focused route-data or rendering checks that exercise mapped, unmapped, and quest turn-in-only rows. Verify all seven new surfaces and the five zone-table families meet the spec without changing the four pre-existing linked surfaces.
- [x] 3.2 Open representative links in the actual website at 1440×900 and 390×844. Verify entity selection and map bounds, a missing-position dash, and readable overflow on list and zone tables.

## 4. Preserve list context on return

- [x] 4.1 Exercise filtered monster, NPC and quest round trips with keyboard and touch. Check an unmapped row, a turn-in-only quest and existing Mining links against the built site.

- [x] 4.2 Cover the shared list pagination loaders and static second pages wherever published. On phones, ensure the new Map action clears both the sticky name and the fade during keyboard navigation. Retain one link per eligible row, independent of the detail link. Check that the selected table page, sort, search and fragment survive the map round trip.

## Candidate verification on 21 December 2026

Compared rendered identity and destination on all 49 catalog pages. Of 387 monsters, 354 had markers. Of 239 NPCs, 236 had markers. Of 275 quests, 273 had mapped contacts. All seven altars and all 32 grouped resource rows linked. Non-links retain an accessible explanation. Tested the turn-in-only Scroll of Divine Restoration and unmapped Relics of the Ancient Faith.

In Chromium at 390 × 844 and 1440 × 900 checked keyboard and touch arrivals, focus clearance and filtered Back navigation. Selected Deer, Bellflower and Iron Ore from Hunter, Herbalism and Mining. In Everfrost selected a monster, NPC, altar and chest, and in Krom Razz a trap. The release preview checks desktop fit for all five overviews after wrapping long names and rewards.

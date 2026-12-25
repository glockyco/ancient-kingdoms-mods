# Guide verification for game 0.10.8.0

Local candidate 7bd465a5 on feat/profession-guides. The [planning measurements](../../plan-shared-game-model/measurements.md) identify the database. Publication and live game acceptance remain separate.

## Gathering and crafting

- Bloodfin Trout has five matching spots. At 100% Fishing with Gilded Wyrmhook, two Deep spots give 20% each per timely cast and 22% with the three costume pieces. Three Ancient spots can give the fish after another escapes. Better primary catches can lower that chance. The two missing coordinates have no map action. Opened the Northern Wastes result.
- Iron Ore gives Agate at 2% per attempt with a Rusty Pickaxe and 0% Mining, from 80% success and 2.5% per success. At 100% Mining with a Draconium Pickaxe the two rates agree. The Sapphire link opens the gem comparison. Gold Ore opens the resource map.
- A target of 21 Bellflowers requires 11–21 successful harvests before bonuses or 630g from Elaris. Checked invalid quantities, blocked tiers, skill changes and the Bellflower map. Map and item references keep their labeled baseline. Guide setup storage is optional and local to each calculator. Tested save, reload, reset, restore, forget, missing tools and unavailable storage.
- Nineteen Potions of Healing cost 38 Bellflowers and 19 Rose Essences. At 0% Alchemy, 19 Greater Potions of Healing average 28.5 failures. The rounded average covers 48 attempts (57.8% chance of finishing), the 90% plan covers 59 (91.4%). Seven Rose Essences owned leaves 111 to find for the latter. Checked reset, arrow upgrades at 101 and above the 999 limit, two packs for 101 wooden arrows and the Bard quest for Soulpiercer. The planner scales direct ingredients. Both budgets assume fixed skill and independent attempts. Neither chooses nested recipes. Redacted inputs do not produce a complete plan.
- Hunter retains the two Goat placements and 10% and 20% baseline chances. At full skill they become 60% and 70%. Panther Hide remains at 7.84%.

## Exploration and progression

- Twilight Forest lists 56 offers. Searching for Apprentice leaves seven. Checked the empty result, restored list, section destinations and Temple of Valaark.
- Checked every linked encounter section on Lord Vaelric and Valaark. The goblets remain in Mechanics. Tested quest navigation from the tooltip and back, including repeat activation. The Alchemist Apprentice chain checks Bellflower quantities 6 and 9. Keep nine, without adding the two checks. Supply totals cover published primary inventory objectives on a single continuation. They stop at forks and joins.
- Sapphire retains all 279 monster rows without scripts. Filtering to Abandoned Mines gives two and survives reload. At 25 eligible kills the estimates are 63.96% for Servant of Okmus and 5.39% for Earth Elemental. No extrapolation from unknown rates or conditional methods.
- Checked every ranked Rogue option and excluded actions with no ranks. Shadowstrike changes from 440% to 500% and from 300 to 350 Rage at ranks 5 and 6. Verified rank selection by keyboard, Stab reset and the skill detail link. These are skill parameters. A damage result against a target still requires the shared character and verified defenses.

## Checks

- Website pnpm check, 1,784 tests in 164 files, and node scripts/build.mjs passed. The build checked 4,436 canonical pages, four aliases, no duplicate groups and ten paginated lists.
- Ten focused checks in scripts/check-preview.mjs passed on the local production build from Hunter and Herbalism gain through Rogue progression. The separate Chromium pass covered 14 routes in six configurations. Dark and light at 1440, dark at 360 and 430, and scripts disabled at 390 and 1440. Development checks also covered dark 390 and 840 and light 320. Tested touch map actions, return navigation, search, numeric input, native disclosures and storage failure. No physical device or live deployment was used.

# Tasks

## 1. Time left on the button

- [x] 1.1 Add the rules that need no game objects in `Features/SkillbarBuffs/Model/`: effect state, time text and drained share. Tests cover an effect without an end, one that just ended and a duration changed by food or song bonuses.
- [x] 1.2 Read the effects behind each visible slot: your buffs, your debuffs on the current target, and the buff of a food, drink, potion or relic. Skip skills the game frames itself. Compare a bar with all of these against the game's buff bar and target frame in the running game.
- [x] 1.3 Draw the frame and the time on the slot, following `AugmentMarksFeature` for finding slots, scene changes and removal. Screenshots at the smallest and largest skillbar scale, on both pages, the extra bar and with a gamepad, show that hotkey, cooldown and item count stay readable.
- [x] 1.4 Add the feature and its switches to the Combat settings. Switching it off in the game removes everything it drew.
- [x] 1.5 Measure the update time with a full bar, three mercenaries and a target. The mean rises by less than 0.3 ms per frame.

## 2. Missing buffs

- [x] 2.1 Add the rules for which skills get a reminder, who counts and when it starts. Tests cover a shared slot, a caster-only buff with a Warrior and a Rogue, Spirit of Wolf in a dungeon, a dead mercenary, a mercenary-only and a pet-only buff, a skill on cooldown, and the last seconds of 60-second, 5-minute and 30-minute buffs. They also cover Fearless Stance and Reckless Devotion before use, after they ran out and after switching the stance off.
- [x] 2.2 List the skills the rule selects from the current export and check each against its tooltip.
- [x] 2.3 Draw the three states. Screenshots show them side by side with an active buff, in colour and in greyscale.
- [x] 2.4 Add the row for buffs without a visible button. In the game, a buff on the other page appears in the row and moves to its button when the page changes, also with the extra skillbar off and with a gamepad.
- [x] 2.5 Cast every kind of buff with a Druid and a Cleric and three mercenaries, the Druid also in a dungeon. Each reminder clears after one cast, and none stays lit for a buff that cannot be cast.
- [ ] 2.6 Check a joined world with a second player: a party member out of range or not loaded is not counted as lacking a buff.

## 3. Food and potions

- [x] 3.1 Add the rules for consumables. Tests cover food that ran out, was removed or was lost on death, the last one used, another food or a stronger potion in the same slot, a potion never used in this session, a drink with and without Tavern Spirit, a race illusion, Elixir of the Wildstride in a dungeon, a click and the 5 minutes.
- [x] 3.2 List the items the rule selects from the current export and check each against its tooltip.
- [x] 3.3 Show the reminder on the item's button or in the row. In the game, eat and drink with the items on the shown page, on the other page and only in the bags, then let the buffs end.

## 4. Your debuffs on the target

- [x] 4.1 Shrink and fade the debuffs of others on the target and locked target frames, and restore the slots when they are reused or the feature is switched off. A fight with a Wizard and a Rogue mercenary shows yours at full size, also in greyscale.

## 5. Release

- [x] 5.1 Add the feature to the mod's README and the website's mod page with a picture.
- [x] 5.2 Run the mod's tests, `dotnet run --project build-tool build` and `pnpm check:citations`.
- [x] 5.3 Add the changelog line when the version is raised for the release.

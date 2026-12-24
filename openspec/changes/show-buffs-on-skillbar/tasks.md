# Tasks

## 1. Time left on the button

- [ ] 1.1 Add the rules that need no game objects in `Features/SkillbarBuffs/Model/`: effect state, time text and drained share. Tests cover an effect without an end, one that just ended and a duration changed by food or song bonuses.
- [ ] 1.2 Read the effects behind each visible slot: your buffs, your debuffs on the current target, and the buff of a food, drink, potion or relic. Skip skills the game frames itself. Compare a bar with all of these against the game's buff bar and target frame in the running game.
- [ ] 1.3 Draw the frame and the time on the slot, following `AugmentMarksFeature` for finding slots, scene changes and removal. Screenshots at the smallest and largest skillbar scale, on the main and extra bar and with a gamepad, show that hotkey, cooldown, item count and augment mark stay readable.
- [ ] 1.4 Add the feature and its switches to the Combat settings. Switching it off in the game removes everything it drew.
- [ ] 1.5 Measure the update time with a full bar, four mercenaries and a target. The mean rises by less than 0.3 ms and no long frame recurs.

## 2. Missing buffs

- [ ] 2.1 Add the rules for which skills get a reminder, who counts and when it starts. Tests cover a shared slot, a caster-only buff with a Warrior and a Rogue, Spirit of Wolf in a dungeon, a dead mercenary, a mercenary-only and a pet-only buff, a buff with a drawback, a skill on cooldown, and the last seconds of 60-second, 5-minute and 30-minute buffs.
- [ ] 2.2 List the skills the rule selects from the current export and check each against its tooltip.
- [ ] 2.3 Draw the three states. Screenshots show them side by side with an active buff, in colour and in greyscale.
- [ ] 2.4 Play a Druid and a Cleric with four mercenaries through a dungeon. Each reminder clears after one cast, and none stays lit for a buff that cannot be cast.
- [ ] 2.5 Check a joined world with a second player: a party member out of range or not loaded is not counted as lacking a buff.

## 3. Your debuffs on the target

- [ ] 3.1 Dim the debuffs of others on the target and locked target frames, and restore the icons when the slot is reused or the feature is switched off. A fight with a Wizard and a Rogue mercenary shows yours at full strength.

## 4. Release

- [ ] 4.1 Add the feature to the mod's README and the website's mod page with a picture, and one changelog line per released part.
- [ ] 4.2 Run the mod's tests, `dotnet run --project build-tool build` and `pnpm check:citations`.

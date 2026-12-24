# Show buffs on the skillbar

## Why

Players lose track of their own effects. Four Discord posts in 2026 ask to see an effect on the skill's own button: a buff and debuff timer on the skillbar (27 January), a [shine on three short self buffs](https://discord.com/channels/901387547110944808/1509695669755973795) (28 May), tracking "on the button itself" because "the buff/consumable bar is too crowded" (17 August), and [the frame bards get for their songs](https://discord.com/channels/901387547110944808/1573407131624013865) for other classes (20 November).

Keeping long buffs up is a second problem. One player often forgets to renew buffs, "the worst ones are the 5 minute ones" (2 September), and another asked for [an outline when a party member lacks a buff](https://discord.com/channels/901387547110944808/1526225718235762718) (13 July). The game gives one cue, a blink in the last 5 seconds in the crowded buff bar.

A third is finding your own debuffs on an enemy [among those of your mercenaries](https://discord.com/channels/901387547110944808/1573496200840351944) (21 November).

The game already solves the first problem for a few skills. `UISkillbarSlot.SetActiveSkillFrame` draws a draining frame, but `UISkillbar.RefreshSkillbarSlot` uses it only for bard songs, Reaper Form, toggle stances, Paladin auras, a running macro and the loaded arrows.

## What changes

Pocket Compendium gets a feature called Skillbar buffs in the Combat group, on by default, with three parts. Each can ship on its own, in this order.

1. The time left on the button. While a skill's effect lasts, its button shows a green frame that drains, like the game's frame for songs, and the time left in the top left corner. A buff counts on you, and a debuff counts on your current target if you cast it. Food, drinks, potions and relics on the skillbar show the time left of their buff.
2. A reminder of missing buffs. A buff you can keep up shows a thick orange frame with a soft glow when you lack it, and from shortly before it ends. If you have it but someone in your group lacks it, the frame is blue and shows how many do in the bottom right corner. If both apply, the frame is orange with the number.
3. Your own debuffs on the target. Debuffs from others are dimmed on the target and locked target frames, so yours stand out.

Part 1 helps every class. Part 2 helps Rangers, Clerics, Wizards and Druids, because the other classes have no buff to keep up apart from songs, stances and forms.

## Out of scope

- Casting, or making mercenaries cast. The mod only displays information.
- A separate row for debuffs. The game has listed debuffs after buffs since v0.9.17.0, and labels their type. Its buff bar finds the buff to cancel by a slot's position (`UIBuffs.OnSlotClicked`), so moving slots risks cancelling the wrong buff.
- A reminder panel beside the skillbar. A buff that is not on a visible bar gets no reminder.
- Skills inside macros, and missing food or potions. Potions cost materials, so running without them is often a choice.
- Heal over time on party members. The buttons show your own state, and the party frames already show each buff draining.

## Decisions

- The marks go on the button and use the game's own look, because the player's attention is already there and the frame is known from songs. ESO [built on-button timers into the game](https://alcasthq.com/eso-ability-bar-timers-for-eso-combat/) after an addon had them, and [ComboGlow](https://www.curseforge.com/wow/addons/comboglow) marks World of Warcraft buttons with the same "up" and "gone" states. A row of missing-buff icons, as in [BuffReminders](https://github.com/zerbiniandrea/BuffReminders), would add one more thing to a crowded screen.
- The time goes in the top left corner, because the other places are taken: an item's count is at the bottom right, an augment mark at the top right, the cooldown in the middle and the hotkey below the icon. The group count can use the bottom right corner, because only items show a count there.
- The states differ in shape as well as colour. The active frame is thin, drains and has a time. The missing frame is thick, whole and glows. The group count is a number. A colour-blind player [reported trouble with debuff colours](https://discord.com/channels/901387547110944808/1502113382688620544).
- Nothing pulses or plays a sound, because a reminder can stay for minutes, for example on the way to a fight.
- A buff counts as one to keep up when it lasts at least 60 seconds and at least as long as its cooldown at the learned rank. This follows from the skill data, so new skills need no list. In 0.10.8.0 it selects 27 skills besides Reaper Form and Unbound Rage, which the game marks itself.
- Buffs with a drawback get no reminder, because leaving them off is a choice. Fearless Stance drains rage and Reckless Devotion lowers Wisdom by 500. They still show the time left. That leaves 25 skills with a reminder.
- Putting a buff on a visible bar is the choice to be reminded of it. One switch turns the whole reminder off, so there is no list to maintain.
- Another buff in the same slot counts as present. Aegolism and Divine Shield replace each other, and mercenaries cast versions of player buffs. The game's mercenaries use the same test (`Pet.HasBuffByNameOrCategory`).
- The group is everyone the buff would reach within its range: you, your living mercenaries, your combat pet, and party members with their mercenaries. Buffs for casters skip Warriors and Rogues. Buffs only for mercenaries or a pet count only those. Spirit of Wolf gets no reminder in dungeons, where it has no effect.
- The reminder starts when a tenth of the duration is left, and at most 30 seconds before the end. That is 30 seconds for a 5-minute buff and 6 for Scale Skin. Recasting resets the full duration, so an earlier warning would waste mana.
- There is no reminder while the skill is on cooldown or you are dead, because you cannot act on it.
- Skills that the game frames itself stay as they are, so no button shows two frames.

## Open questions

- Whether the time stays readable beside a cooldown number and an augment mark at the smallest skillbar scale. A screenshot of a full bar settles it.
- Whether the target frame keeps a dimmed icon between its updates. `UITarget.RefreshTargetBuffs` sets the sprite but not the colour, which suggests it does. A check in the running game settles it.
- Whether a debuff stays marked as yours when a mercenary casts the same one. There is one entry per name and the last cast replaces it, so ownership can switch during a fight. If it flickers, part 3 treats any debuff you know as yours.
- What the feature costs per frame. The limit is a mean rise of 0.3 ms with a full bar, four mercenaries and a target.

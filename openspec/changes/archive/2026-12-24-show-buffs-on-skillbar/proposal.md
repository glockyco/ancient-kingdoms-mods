# Show buffs on the skillbar

## Why

Players lose track of their own effects. Four Discord posts in 2026 ask to see an effect on the skill's own button: a buff and debuff timer on the skillbar (27 January), a [shine on three short self buffs](https://discord.com/channels/901387547110944808/1509695669755973795) (28 May), tracking "on the button itself" because "the buff/consumable bar is too crowded" (17 August), and [the frame bards get for their songs](https://discord.com/channels/901387547110944808/1573407131624013865) for other classes (20 November).

Keeping long buffs up is a second problem. One player often forgets to renew buffs, "the worst ones are the 5 minute ones" (2 September), and another asked for [an outline when a party member lacks a buff](https://discord.com/channels/901387547110944808/1526225718235762718) (13 July). Bosses such as Scaleblight also remove every buff, food and elixirs included. The game gives one cue, a blink in the last 5 seconds in the crowded buff bar.

A third is finding your own debuffs on an enemy. One player asked to make [those of mercenaries smaller](https://discord.com/channels/901387547110944808/1573496200840351944) (21 November).

The game already solves the first problem for a few skills. `UISkillbarSlot.SetActiveSkillFrame` draws a draining frame, but `UISkillbar.RefreshSkillbarSlot` uses it only for bard songs, Reaper Form, toggle stances, Paladin auras, a running macro and the loaded arrows.

## What changes

Pocket Compendium gets a feature called Skillbar buffs in the Combat group, on by default, with four parts. Each can ship on its own, in this order.

1. The time left on the button. While a skill's effect lasts, its button shows a thin green line around the icon that drains, like the game's frame for songs, and the time left in the top left corner. A buff counts on you, and a debuff counts on your current target. A buff for a single friend counts on a friendly target, or else on whoever in the group has it longest. Food, drinks, potions and relics on the skillbar show the time left of their buff.
2. A reminder of missing buffs. The icon of a buff you can keep up gets a fine orange line with a soft glow when you lack it, and from shortly before it ends. If you have it but someone in your group lacks it, the glow is blue and a number shows how many do in the bottom right corner. If both apply, the glow is orange with the number. When the button is not on screen, such as on the other skillbar page, the skill's icon appears with the same glow in a small row above the skillbar.
3. A reminder of food and potions. When the buff of one you used ends and you have another, its button or an icon in the same row glows orange.
4. Your own debuffs on the target. Debuffs from others are drawn smaller and faded on the target and locked target frames, so yours stand out.

Part 1 and part 3 help every class. Part 2 mainly helps Rangers, Clerics, Wizards and Druids, because the other classes have hardly any buff to keep up apart from songs, stances and forms.

## Settings

The feature has one row with its switch in the Combat group, below Boss skills, and a page of its own behind the gear. All five settings are on by default.

| Section | Setting | Values |
| --- | --- | --- |
| Skillbar | Time left | on, off |
| Reminders | Missing buffs | Off, You, Group |
| Reminders | Food and potions | on, off |
| Reminders | Row above the skillbar | on, off |
| Target | Shrink others' debuffs | on, off |

Each setting switches off one thing a player may not want. "You" is for players who leave the group's buffs to others. There is no list of buffs, because the skillbar already is that list, and none for warning times or colours, because the defaults follow each buff's duration. The row is moved and scaled like the other panels and returns to its place through Layout in the General group.

## Out of scope

- Casting or using items, or making mercenaries do it. The mod only displays information.
- A separate row for debuffs. The game has listed debuffs after buffs since v0.9.17.0, and labels their type. Its buff bar finds the buff to cancel by a slot's position (`UIBuffs.OnSlotClicked`), so moving slots risks cancelling the wrong buff.
- Skills inside macros, and buffs that are on none of the skillbars.
- The food and potions of mercenaries, which use their own.
- Heal over time on party members. The buttons show your own state, and the party frames already show each buff draining.

## Decisions

- The marks go on the button and use the game's own look, because the player's attention is already there and the frame is known from songs. ESO [built on-button timers into the game](https://alcasthq.com/eso-ability-bar-timers-for-eso-combat/) after an addon had them, and [ComboGlow](https://www.curseforge.com/wow/addons/comboglow) marks World of Warcraft buttons with the same "up" and "gone" states.
- The row above the skillbar shows only what no visible button can. The main skillbar has two pages of 20 slots and shows one, and players put long buffs on the page they rarely open. A row for every missing buff, as in [BuffReminders](https://github.com/zerbiniandrea/BuffReminders), would repeat the lit buttons. An empty row takes no space. A slot also counts as hidden when the extra skillbar is off, or when a gamepad shows 12 of the 20.
- The time goes in the top left corner, because the other places are taken: an item's count is at the bottom right, an augment mark on equipment at the top right, the cooldown in the middle and the hotkey below the icon. The group count can use the bottom right corner, because only items show a count there.
- Marks hug the icon and leave the button's stone frame visible. A fine bright line sits on the icon's edge, and its light fades within 9 units, so lit neighbours stay separate buttons. A thicker frame with a solid glow merged several lit buttons into one block of colour. The row uses the skillbar's own slot images, so it looks like more of the skillbar.
- Numbers are white with a dark contour over a shaded corner, so they stay readable on bright icons and beside the game's cooldown number.
- The states differ in shape as well as colour. An active buff has a thin line that drains and a time. A missing one glows. Blue, for others, keeps the time of your own buff beside their number, which tells it from orange in greyscale. A colour-blind player [reported trouble with debuff colours](https://discord.com/channels/901387547110944808/1502113382688620544).
- A buff about to end glows in full with its time instead of draining, because a line that drains is almost gone at that point.
- A glow fades in once. Nothing pulses or plays a sound, because a reminder can stay for minutes, for example on the way to a fight.
- A buff counts as one to keep up when it lasts at least 60 seconds and at least as long as its cooldown, both as they are for this character. This follows from the game's data, so new skills and items need no list. In 0.10.8.0 it selects 27 class skills besides Reaper Form and Unbound Rage, which the game marks itself. It selects all food except Festive Lollipop, the stat, resistance, speed and experience potions, Rune Ward Emblem and Amulet of Immortality. It leaves out drinks, which last 60 seconds with a cooldown of 90, until Tavern Spirit makes them last as long as the cooldown.
- Having a class buff on a skillbar is the choice to be reminded of it, so there is no list to maintain.
- A consumable gets a reminder only after its buff was on you in this session, because players have potions they don't want to use now. It counts however the buff ended: time, death or a boss that removes buffs. The reminder goes away when you use one, when another fills its slot, when you have none left, when you click it in the row, or after 5 minutes. Race illusions get none, because they only change your looks.
- A buff with a drawback follows the same rule as consumables. The drawback is any negative bonus in the game's data, which selects Fearless Stance, which drains rage, and Reckless Devotion, which lowers Wisdom by 500. Someone who never uses them isn't told to, and someone who does learns that they ran out. Cancelling such a buff yourself brings no reminder.
- Another buff in the same slot counts as present. Aegolism and Divine Shield replace each other, and mercenaries cast versions of player buffs. The game's mercenaries use the same test (`Pet.HasBuffByNameOrCategory`).
- The group is everyone the buff would reach within its range: you, your living mercenaries, your combat pet, and party members with their mercenaries. Buffs for casters skip Warriors and Rogues. Buffs only for mercenaries or a pet count only those. Spirit of Wolf and Elixir of the Wildstride get no reminder in dungeons, where they don't work.
- The reminder starts when a tenth of the duration is left, and at most 30 seconds before the end. That is 30 seconds for a 5-minute buff and 6 for Scale Skin. Recasting resets the full duration, so an earlier warning would waste mana.
- There is no reminder while the skill or item is on cooldown or you are dead, because you cannot act on it. The same holds for a skill that costs more than your maximum mana. Being low on mana for a moment keeps the reminder.
- A buff for a single friend, Thornspikes, counts as missing only when nobody in the group has it, because it is meant for one of them.
- The time on a debuff's button counts whoever cast it. The game keeps one entry per name and the last cast replaces it, so a debuff you know also stays at full size on the target after a mercenary renews it.
- Skills that the game frames itself stay as they are, so no button shows two frames.
- Debuffs from others shrink as well as fade, because fading alone was hard to tell apart in a sketch. This applies to monsters. On a friend every debuff matters, and an effect without a known caster, such as a boss's own weakness, keeps its look. `UITarget.RefreshTargetBuffs` resets each icon's colour on every update, so the mod changes the slot's scale and the opacity of the whole slot, which the game doesn't set.

## Cost

A refresh takes 0.24 ms and runs five times a second. Every other frame costs 0.003 ms. Measured in 0.10.8.0 with 13 buttons in use and three mercenaries, against a limit of 0.3 ms per frame.

## Known limit

Joined worlds are untested. Party members this client has not loaded are left out by the code (`GroupReader.AddParty`), but no session with a second player has confirmed it.

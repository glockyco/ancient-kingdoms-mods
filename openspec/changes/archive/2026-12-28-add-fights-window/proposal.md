# Add the Fights window

## Why

Players can't see which mercenary does what, or what killed them. They ask for "[whose doing what while trying to build out a team](https://discord.com/channels/901387547110944808/901387548516044801/1497083727589933137)", for "[my dps with real bosses](https://discord.com/channels/901387547110944808/901387548516044801/1567205243765395617)", for [the damage an enemy does to a mercenary](https://discord.com/channels/901387547110944808/1328122588005662801/1491938827546398842), and one writes "[I cannot get better if I don't know what is killing me](https://discord.com/channels/901387547110944808/1437547757370867762)".

The game's meter shows totals and shares only, until someone resets it. Its developer [removed damage per second to keep it clean](https://discord.com/channels/901387547110944808/901387548516044801/1553796070536904816). When the player dies, the game removes the living mercenaries (`Player.DestroyLivingMercenariesOnOwnerDeath`) and their rows go with them. In a test fight it credited a druid with 100% although her rogue had done 69%.

## What changes

Pocket Compendium gets a feature called Fights in the Combat group. It records each fight and shows it in a window with four views:

| View | Shows |
| --- | --- |
| Damage | Total, per second and share for each person. Opening a name lists skills with hits and average. |
| Healing | The same for healing that landed. Wasted healing has its own column. |
| Taken | Damage each person took. Opening a name lists the enemies' skills and damage types. |
| Deaths | Each death with the hits and heals that led to it and the health after each. |

The window has two sizes. The small one stays open during a fight and lists everyone's amount per second and share, for damage, healing or damage taken. Pointing at it shows the fight's name and the arrows, and a click on a name opens the large one with the four views.

The arrows in the header step through the last 25 fights and "All Fights", their sum. "Boss Only" leaves out everyone but the boss, in a fight that had one. The window opens from a name in the game's meter, from a button on the game's death window, from the book on the minimap and with a key.

## Out of scope

- Changing the game's meter, or replacing it.
- Rankings, ratings, graphs, posting to chat and saving fights to disk.
- Threat, and how long buffs were up.
- Asking a host's Pocket Compendium for skill names. Sharing could carry them later.

## Decisions

- Per second divides by the length of the whole fight, as Details!, Skada, WoW's built-in meter, Warcraft Logs, Elite Insights and Erenshor Combat Meter do by default. Someone who died is marked with the time, and hovering over a name adds the value while alive. A strong mercenary that died early otherwise looks weak. Two values side by side confused players of Warcraft Logs, whose author moved the second into tooltips. "While alive" needs no rule for how long a pause may be, which other meters set anywhere from 1.5 to 10 seconds.
- The window opens small, because the large one covers too much of a fight. Both sizes are one window with one place and one key, so there is no second panel to arrange. The small one keeps its header hidden like the compact boss list.
- A fight starts with the first damage the group does to an enemy, also over time, or with the first direct hit it takes. Poison the group takes and healing don't start one, and poison that goes on after the last enemy doesn't make it longer. It ends 3 seconds after the last hit, once no living enemy of the fight targets the group. The game counts companions as out of combat after 3 seconds (`Pet.restStateTime`), but unlike other games it has no lasting combat state, so a boss that is being kited needs the second condition.
- The length runs from the first hit to the last one, without the wait. "All Fights" adds these lengths up, so walking doesn't count.
- A fight shorter than 5 seconds goes into "All Fights" only, as Details! and Skada discard such fights. A fight with a boss or a death is always listed.
- A fight carries the name of its strongest enemy: boss, fabled, elite, then most health.
- The group is the player, the party, their mercenaries, pets and summons. Pets and summons count for their owner, as in the game's meter.
- Damage counts what the target's health lost, like the game's meter, so the killing blow's excess is left out.
- A death's list starts at the last moment with at least 90% health and goes back at most 30 seconds. Other meters keep 5 to 10 seconds, which hides a slow death by poison or missing heals.
- Mercenaries the game removes with their owner are marked "left", not dead.
- Everything lives in memory until the player quits. A fight keeps sums per person, skill and enemy instead of every hit, and only the last 30 seconds of each person's hits and heals, for a death.

### Reading fights in one's own world

The process that runs the world calculates every hit, so hooks there see the skill.

- `Combat.DealDamageAt` marks the attacker, target, skill and damage type while it runs. `Combat.RecordMeterDamage`, called inside it, gives the damage that landed.
- Thorns and parries call it for the target of the attack, so a credit to anyone but the attacker is their own "Thorns and parries" and never the attacker's skill.
- `Skills.RecordOverTimeMeterValue` gives damage and healing over time with the effect's name. The game credits nobody when the source is gone, but the person still took the damage, so it counts under Taken.
- `VirtueCombat.ReceivedHealing` returns each heal before it is capped, with its target. `Combat.RecordMeterHealing` follows with the part that landed. The difference is wasted.
- `Combat.RpcOnReceivedDamaged` outside a hit and not over time is a trap.

### Reading fights as a guest

A guest's game receives each hit, also over time, with target, attacker, amount and damage type but no skill. That covers Damage and Taken by enemy and damage type, "Boss Only" and deaths.

The amount includes what exceeds the target's health, and the health arrives before or after the hit. The totals of the game's meter arrive beside the hits and grow by what landed, so they decide how much of each hit counts. In a recording from a dedicated server, this gives the meter's totals exactly. What a person takes counts with the whole amount, because nothing sent says how much of a killing blow landed.

Heals come without the healer. Who healed how much also comes from the meter's totals, so a guest sees no wasted healing. The window says that skill names only show in one's own world. It never guesses a skill from an animation.

## Open questions

- What recording costs with many strangers fighting nearby. With four mercenaries against a boss, the hooks take 0.03 ms per frame. Every hit in the world passes them.

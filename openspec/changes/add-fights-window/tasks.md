# Tasks

## 1. Settle what the game reports

- [x] 1.1 Probe direct heals, area heals, lifetap, heals over time, a trap and thorns in the running game with four mercenaries. The recorded sums match the game's meter for everyone.
- [x] 1.2 Join a dedicated server and compare what a guest receives with the server's own numbers.
- [x] 1.3 Measure the cost of the hooks in a fight with four mercenaries. The mean rises by less than 0.3 ms per frame.

## 2. Record fights

- [x] 2.1 Add the rules without game objects in `Features/Fights/Model/`: start, end, name, sums, shares, per second, alive time, history and "All Fights". Tests cover a kited boss, trash pulled in a row, a short fight, an early death, a revive, a mercenary that joins late and an owner's death.
- [x] 2.2 Add the deaths' lists. Tests cover a one-shot, a slow death, a heal in between, a trap and a death without any recorded hit.
- [x] 2.3 Feed the rules from the hooks in one's own world. In the game, sums match the game's meter in a boss fight with four mercenaries.
- [x] 2.4 Feed them from the synced values as a guest. Tests cover a reset of the game's meter. On a dedicated server, totals match it.

## 3. Show them

- [x] 3.1 Build the window with the four views, the fight arrows, "All Fights" and "Boss Only", on the mod's panel parts. Screenshots show each view with one and with ten people, at the smallest and largest size, and in Spanish and Chinese.
- [x] 3.2 Open it from a name in the game's meter, the death window, the book on the minimap and a key. Closing it works from each.
- [x] 3.3 Add the feature and its settings to the Combat group. Switching it off removes everything it drew.
- [x] 3.4 Add the small list for during a fight, and move "Boss Only" beside the tabs of the large window. Screenshots from a boss fight show both, and the small one at the smallest and largest interface scale.

## 4. Release

- [x] 4.1 Add the feature to the mod's README and the website's mod page with a picture.
- [ ] 4.2 Run the mod's tests, `dotnet run --project build-tool build`, `pnpm check:citations` and `pnpm check:docs`.
- [x] 4.3 Add the changelog line when the version is raised for the release.

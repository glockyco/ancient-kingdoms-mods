# Combine panels into tabs

## Why

With the Fights window, five of Pocket Compendium's panels can be open during a boss fight, beside the game's own meter. Bosses, Gathering and Professions are of no use there, but a player who runs past enemies to gather still wants to see Gathering.

## What changes

The player can combine the four panels of the book menu: Bosses, Gathering, Professions and Fights.

- Dropping a panel onto another makes them tabs of one panel. A mark on the lower panel shows where the dragged one would go.
- Dragging a tab along the row changes the order. Dragging it away separates it.
- Only a player's own action changes which panel shows: a click on a tab, or opening a panel from the book, with its key, from the game's meter or after a death.

## Out of scope

- Hiding or switching panels by themselves, such as at the start of a fight. A player running past enemies would lose the panel they were using.
- Hiding the game's meter while Fights is open. The player opens Fights with a click on that meter, so it shouldn't vanish.
- Boss skills, the buff reminders and notices, which come and go by themselves.

## Decisions

- The front tab shows its name and the others only their icon, so four tabs fit above the narrow panels.
- Below tabs, a panel's header shows only while the pointer is on it, as in the compact style. The tab already names the panel, and tabs plus header plus Gathering's own tabs would be three rows before the first tile. The large Fights window keeps its header, which names the fight.
- Combined panels share their place and lock. Each keeps its own size and style.
- A closed panel keeps its place among the tabs for when it's opened again.
- A panel that already lies over another one combines with it only after the pointer has left the other and come back, so nudging it doesn't combine them.
- Resetting the panels separates them.

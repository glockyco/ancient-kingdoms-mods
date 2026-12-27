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

- A combined window has one header. The tabs take the title's place at its left, the title follows them, and the buttons of the panel in front stay at its right. The header always shows, also for compact panels, which hide theirs while they stand alone, because a player needs to see the tabs and every button without searching.
- The tabs are icons that keep their place whichever is chosen. The title names the chosen one, and a tooltip names each.
- Every tab lays out to the window's width, so switching doesn't change its size. The width is a whole number of tiles, which the boss list, Gathering and Professions draw at the same size, so tiles meet the edge. Five tiles are the least, and six with three or four tabs, so the title fits beside them. The large Fights view is wider, because its columns need it.
- The small Fights list has no room for the fight's name beside the tabs, so it names an earlier fight above the list. The running one needs no name.
- Gathering's icon is a basket, because the leaf stands for herbs in the row below.
- Combined panels share their place, width and lock. Separated again, each has its own width and style as before.
- A closed panel keeps its place among the tabs for when it's opened again.
- A panel that already lies over another one combines with it only after the pointer has left the other and come back, so nudging it doesn't combine them.
- Dragging a tab away leaves the panel that showed before in front of the others.
- Where panels overlap, only the topmost one takes the pointer, and a press brings a panel to the front. Before, a click could reach the lower panel, and a covered header couldn't be grabbed.
- Resetting the panels separates them.

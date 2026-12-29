# Respawner

Marks dead monsters and gathering spots with the time until they respawn, and lets the host respawn them early.

Not published as a download. `build-tool deploy` installs it with the other mods.

## Use

In the world, hold Alt. Markers appear over the waiting monsters and spots on and just around the screen. Left-click a marker to make the game check its monster for a respawn at once, or to make its spot ready. A monster with a respawn chance below 100% can fail that check, and its full timer then starts again. A click on one of the game's windows, such as the map, respawns nothing.

## Settings

None.

## Limits

It works only in a world you host. The server does not send other players a monster's respawn time, and on someone else's server a spot made ready changes only your copy.

## Requirements

MelonLoader and [FieldDefaultValueHookFix](../FieldDefaultValueHookFix/README.md).

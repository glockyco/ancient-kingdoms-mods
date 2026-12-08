---
name: hotrepl-runtime-inspection
description: Inspect or control the running Ancient Kingdoms game through HotRepl. Use when reading live game state, measuring live behaviour such as a timing or a cadence, verifying what a client of a remote server receives, running a typed control command, or verifying REPL readiness.
---

# HotRepl runtime inspection

## Workflow

1. Deploy the host with `build-tool deploy-host`. See `build-tool/Commands/DeployHostCommand.cs:DeployHostCommand`.
2. Launch the game and wait for the bootstrap. See `build-tool/Commands/LaunchCommand.cs:LaunchCommand`.
3. Query the running game from another terminal with `pnpm exec hotrepl`.

HotRepl accepts one WebSocket client. A new client disconnects the existing client, including one that only requests a handshake.
Do not run `pnpm exec hotrepl info` or another client while `build-tool export` owns the connection.
Use a TCP connection without a WebSocket handshake to check whether the endpoint is occupied.

```sh
dotnet run --project build-tool deploy-host --hotrepl-repo <HotRepl-repo>
dotnet run --project build-tool launch --wait
pnpm exec hotrepl info --json
pnpm exec hotrepl run game.useScratchDatabase '{}' --json
pnpm exec hotrepl run world.summary '{}' --json
pnpm exec hotrepl run world.enter '{}' --json
```

## Redirect before database access

The redirect command owns the database selection and refuses a late redirect. See
`mods/HotReplCommands/Commands/UseScratchDatabaseCommand.cs:UseScratchDatabaseCommand`.

Call `game.useScratchDatabase` before a command that can open or write the database.
A read-only `world.summary` call can confirm the launch identity before the redirect.
The redirect result reports the opened path and whether it is a scratch path.
It also determines the available characters because the roster comes from the selected database.

Confirm the reported path before continuing.

## The roster is capped, and the selection screen caches it

The selection screen caps the roster in `server-scripts/UICharacterSelection.cs:SelectCharacterPreview`.

`character.create` can remove the exact `replaceCharacterName` from an earlier run.
It returns `rosterSlotFreed` without creating the replacement because the selection screen keeps the list
it already read. Quit, relaunch, redirect the database again, then retry the creation.

A run that creates characters therefore has a budget. Give each created character a name that says
which run made it. Pass only one of those owned names as `replaceCharacterName`. Never let the command
choose a player character to remove.

## Refusals are the guard, not an obstacle

`game.useScratchDatabase` refuses once the game has opened its own database, which happens when the
start screen appears. A slow start to a session reaches that point.

Treat the refusal as the guard working. Do not continue into anything that creates or changes a
character after it, because the target is then player data. Quit, relaunch, and redirect first.

## Capture zone shots

Choose character-dense areas for zone shots. Prefer bosses or higher-level areas only when they are reasonably busy, because a lone boss does not represent the zone well.

`compendium build` needs a shot of every published zone, framed by
`build-pipeline/zone_shot_focal_points.json`. Capture them in a scratch session. With the mods
deployed and the game closed:

```sh
dotnet run --project build-tool launch --wait
pnpm exec hotrepl run game.useScratchDatabase '{}' --json   # must report isScratch=true
# Only when the scratch roster lacks HomeArt:
pnpm exec hotrepl run character.create '{"characterName":"HomeArt","class":"warrior","race":"human"}' --json
pnpm exec hotrepl run world.enter '{"character":"HomeArt"}' --json
pnpm exec hotrepl run capture.zoneShots '{}' --json
pnpm exec hotrepl run game.quit '{}' --json
```

Before launching, create `ancientkingdoms_Data/verification-scratch/` in the game folder if it is
missing. `game.useScratchDatabase` refuses a missing directory or a linked path. It opens
`game.dat` inside that directory, which need not already exist. If a redirect is refused, quit,
prepare the directory, then relaunch and redirect before the player database opens.
`references/commands.md` gives the focal-point format and the capture's options.

### Capture procedural Chambers layouts

The default capture covers authored zones and Temple anchors. Capture Chambers records explicitly
from real entered runs. The following starts a new owned scratch character and captures three
first-chamber layouts without solving or replacing a trial:

```sh
dotnet run --project build-tool launch --wait
pnpm exec hotrepl run game.useScratchDatabase '{}' --json
# Continue only after isScratch=true. Use a fresh run-owned name.
pnpm exec hotrepl run character.create '{"characterName":"ChaosArtNov14","class":"warrior","race":"human"}' --json
pnpm exec hotrepl run world.enter '{"character":"ChaosArtNov14"}' --json
pnpm exec hotrepl run character.raiseLevel '{"level":40}' --json
pnpm exec hotrepl run inventory.grant '{"itemName":"Seal of Chaos","amount":3}' --json
pnpm exec hotrepl run chambers.enter '{}' --json
pnpm exec hotrepl run chambers.state '{}' --json
pnpm exec hotrepl run capture.zoneShots '{"captureIds":["chambers_of_chaos"]}' --json
pnpm exec hotrepl run chambers.navigate '{"action":"leave"}' --json
pnpm exec hotrepl run chambers.enter '{}' --json
pnpm exec hotrepl run chambers.state '{}' --json
pnpm exec hotrepl run capture.zoneShots '{"captureIds":["chambers_of_chaos_layout_2"]}' --json
pnpm exec hotrepl run chambers.navigate '{"action":"leave"}' --json
pnpm exec hotrepl run chambers.enter '{}' --json
pnpm exec hotrepl run chambers.state '{}' --json
pnpm exec hotrepl run capture.zoneShots '{"captureIds":["chambers_of_chaos_layout_3"]}' --json
pnpm exec hotrepl run chambers.navigate '{"action":"leave"}' --json
pnpm exec hotrepl run game.quit '{}' --json
```

Wait for each entry receipt to report readiness. Review each PNG before keeping it.
The focal file starts at each live entrance. Adjust its room-relative offset and composition note
to frame representative creatures and scenery, then recapture that ID. Different seeds alone do
not establish visibly different layouts. Repeat a real entry when the selected layouts look alike.
Do not seed the run or create a showcase room.

Receipts merge, so capturing an illustration retains earlier zone shots. Changing a focal point,
mode or PNG invalidates its old receipt. The [command reference](references/commands.md#zone-framing-and-receipts)
defines provenance, cleanup and the publication-safety review.

If redirection reports `scratchSaveChoiceRequired`, the game's `SaveStartupGuard.ChoiceRequired`
has found differing main and pending-local scratch saves after an unclean exit. Resolve that
scratch save choice through the game, then quit, relaunch and redirect again. Do not continue
with scratch setup after the refusal.

## One endpoint for each instance

Two instances on one port do not both serve. The first keeps the endpoint, so every later command
answers from the older process while the newer window is the one on screen. Give a second instance a
different `HOTREPL_PORT`. `build-tool launch` passes it to the game, and every `build-tool` command
connects its own client to the same port (`build-tool/Configuration/LocalConfigLoader.cs:ResolveHotReplEndpoint`).
For the CLI, set `HOTREPL_URL` to match. The default endpoint is documented in
`node_modules/@hotrepl/cli/README.md`.

Other programs on the machine may already serve HotRepl on that port, such as another project's game
or a sim worker. Wine lets a second process bind the same port, so a client then reaches either one,
and two clients displace each other. Check the port with `lsof -nP -iTCP:<port> -sTCP:LISTEN` before
launching, and use a free one.

Before relaunching, check for an orphaned `ancientkingdoms.exe` process.

Quit with `game.quit` at the end of a session. A hard kill is safe for player data when the run
redirected the database. The player save keeps its content hash and leaves no write-ahead sidecar.

## Hover and click through the game's Input System

Hover or click with `ui.pointer`, then take the screenshot while it holds the pointer:

```sh
pnpm exec hotrepl run ui.pointer '{"path":"PC_GatheringButton","action":"click"}' --json
pnpm exec hotrepl run ui.pointer '{"x":1356,"y":785,"holdSeconds":6}' --json
pnpm exec hotrepl run unity.screenshot.capture '{}' --json
```

It drives the Input System that the game and Pocket Compendium read (`mods/PocketCompendium/Core/Ui/Pointer.cs`). OS mouse events and `Mouse.WarpCursorPosition` set no pointer that lasts, because the next real cursor event replaces it. Two traps remain in an `eval` that places the pointer itself:

- `GetWorldCorners` writes nothing into a managed array through Il2Cpp, so its corners stay (0,0). Take a rect's centre with `rect.TransformPoint(rect.rect.center)`.
- A rect drawn in the same `eval` has no layout yet, so point at it in the next call.

While it holds, `ui.pointer` overrides the real mouse. A person pressing the mouse in the game window then drags with their own cursor and ends at the held point, which can throw a panel across the screen. Keep holds short while someone else may use the game, and move the pointer aside with a hold of a second or less.

A tooltip that follows gamepad focus shows without any pointer: set `GameManager.isUsingGamepad = true` and `EventSystem.current.SetSelectedGameObject(button)`, and undo both afterwards.

## References

Each entry states what goes wrong without it, because a reader who judges relevance from a topic
usually decides the topic does not apply.

- `.agent/skills/hotrepl-runtime-inspection/references/observing-behaviour.md`. Read this before any
  measurement. Without it a measurement runs one shell call at a time, the subject dies between calls,
  and the window returns nothing. It also covers the two events that refuse a listener and the
  coroutine failure that holds the only job slot. A screenshot settles an empty result that scalars
  cannot.
- `.agent/skills/hotrepl-runtime-inspection/references/commands.md`. Read this before driving the game
  by hand. Without it a typed command that already does the work is reimplemented as an `eval`, and
  its arguments and reported fields are guessed.
- `.agent/skills/hotrepl-runtime-inspection/references/client-and-server.md`. Read this before
  reporting any figure read from a client. Without it a plain server field reads as zero rather than
  failing, and the zero is published as a measurement.
- `.agent/skills/hotrepl-runtime-inspection/references/profiling-frames.md`. Read this before measuring
  a stutter or a per-frame cost. Without it a single window per condition blames a mod for the game's
  own bursts of slow frames, and frames from two sessions are compared although their pacing differs.


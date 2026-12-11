# mod-loader-startup Specification

## Purpose

Defines what a game start does when the installed MelonLoader build cannot load mods for the game's current build, so that a game update never stops the game from starting and the player knows why mods are off and what happens next.

## Requirements

### Requirement: A start the loader cannot handle runs without mods

Before MelonLoader generates the game's assemblies, the updater SHALL skip generation and mod loading when the installed MelonLoader build does not list the game's IL2CPP metadata version or Unity version as supported. The game SHALL then start without mods, without MelonLoader's "INTERNAL FAILURE!" box and without waiting on any console.

#### Scenario: A Unity update with new metadata

- **WHEN** the game moves to a metadata version the installed build does not list and the game starts
- **THEN** the game reaches its start screen without mods and no "INTERNAL FAILURE!" box appears

#### Scenario: A supported game build

- **WHEN** the installed build lists the game's metadata and Unity versions
- **THEN** MelonLoader generates the assemblies if needed and loads mods as before

### Requirement: A failed generation is not repeated for the same builds

When generation for the same game build, MelonLoader build and mods did not finish at two starts in a row, the updater SHALL skip generation and mod loading. It SHALL try generation again once the game build, the MelonLoader build or the mods change.

#### Scenario: Generation failed twice

- **WHEN** generation failed for game build 0.10.7.0 with MelonLoader build 4 at two starts in a row and the game starts again with the same builds
- **THEN** the game starts without mods and without spending the generation time

#### Scenario: Generation closed once

- **WHEN** the player closed the game once while generation ran
- **THEN** the next start generates again

#### Scenario: A new loader build

- **WHEN** MelonLoader build 5 is installed afterwards
- **THEN** the next start generates the assemblies again

### Requirement: The player hears once why mods are off

When a start runs without mods for one of the reasons above, the updater SHALL show a dialog before the game window, once per game build and MelonLoader build. With "Install updates for me" the dialog SHALL say that the fixed MelonLoader installs as the game starts. Otherwise it SHALL name the install page to download it from.

#### Scenario: Updates are on

- **WHEN** the answer is "Install updates for me" and the first start without mods for this game build begins
- **THEN** a dialog titled "Pocket Compendium" says "Ancient Kingdoms was updated, and MelonLoader can't load mods for this version yet. The game starts without them. When a fixed MelonLoader is out, Pocket Compendium installs it as the game starts."

#### Scenario: Updates are off

- **WHEN** the answer is "Only tell me about updates", "Don't check for updates" or not given yet
- **THEN** the dialog's last sentence says "When a fixed MelonLoader is out, download it from ancient-kingdoms.compendiums.org/mods/install."

#### Scenario: A later start

- **WHEN** the game starts again with the same game and MelonLoader builds
- **THEN** no dialog appears

### Requirement: The loader's Unity files come from the installation

Before generation, when MelonLoader would need its Unity dependency archive for the game's Unity version and does not have it, the updater SHALL build that archive from the Unity assemblies in the installation's `server/server_Data/Managed` folder when their Unity version matches the game's. Generation SHALL run without contacting MelonLoader's web API or GitHub.

#### Scenario: No upstream archive for the new Unity version

- **WHEN** the game moves to Unity 6000.7, the installed build supports it, and LavaGang has published no 6000.7 archive
- **THEN** generation finishes and mods load in that start

#### Scenario: The server files are from another Unity version

- **WHEN** the server folder's Unity version differs from the game's
- **THEN** the updater builds no archive and the start runs without mods as above

### Requirement: Cpp2IL never waits for input

Our Cpp2IL build SHALL exit with a non-zero code on every failure instead of waiting for Enter.

#### Scenario: Unsupported metadata

- **WHEN** Cpp2IL meets a metadata version it cannot read
- **THEN** it exits with an error and the start continues without mods

### Requirement: Two failed starts in a row turn mods off

When two starts in a row with mods ended without the player entering the world or quitting the game, the next start SHALL run without mods and say so in a dialog. Mods SHALL stay off until the game build, the MelonLoader build or a mod changes.

#### Scenario: A crash on world entry

- **WHEN** the game crashes while entering the world at two starts in a row
- **THEN** the third start runs without mods and the dialog says "The game closed unexpectedly twice in a row with mods, so it starts without them until Ancient Kingdoms, MelonLoader or a mod is updated."

#### Scenario: Quitting from the start screen

- **WHEN** the player quits from the start screen twice in a row
- **THEN** the next start loads mods

### Requirement: Shift skips mods for one start

When Shift is held as the game starts, that start SHALL run without mods and without a dialog. The next start SHALL load mods again.

#### Scenario: Shift held

- **WHEN** the player holds Shift while the game starts
- **THEN** the game starts without mods, and the next start without Shift loads them

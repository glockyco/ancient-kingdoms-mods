# Spec Delta

## ADDED Requirements

### Requirement: Automatic installs cover the fixed MelonLoader

With "Install updates for me", the updater SHALL install a MelonLoader build that the signed mod list names when its build number is higher than the installed one. Files MelonLoader loads after plugins SHALL apply in the same start. The other files SHALL apply from the next start, and a start that needs them to load mods SHALL run without mods and show "Pocket Compendium updated MelonLoader. The game starts without mods this time. Start it again to load them." With other answers the updater SHALL install no MelonLoader build.

#### Scenario: A Cpp2IL fix

- **WHEN** mods are off after a game update and build 5 fixes only Cpp2IL
- **THEN** the next start installs build 5 before generation and loads mods in that start

#### Scenario: A runtime fix

- **WHEN** build 5 changes a file MelonLoader loaded before the updater ran
- **THEN** that start runs without mods and shows the restart dialog, and the following start loads mods

#### Scenario: "Only tell me about updates"

- **WHEN** the answer is "Only tell me about updates" and build 5 is out
- **THEN** nothing of MelonLoader changes

#### Scenario: A player who chose automatic updates before

- **WHEN** a player answered "Install updates for me" in Pocket Compendium 1.6.4 and 1.6.5 loads
- **THEN** the answer stays, no question appears, and the updater installs MelonLoader builds from then on

## MODIFIED Requirements

### Requirement: Pocket Compendium writes its updater

When the player chooses "Install updates for me", or clicks Install, Pocket Compendium SHALL write its updater into the game's `Plugins` folder when it is missing, and SHALL write its update code when its own copy is newer than the newest one installed. It SHALL also write the updater when a newer copy of itself waits in the Mods folder. With "Don't check for updates" the updater SHALL NOT contact the website.

#### Scenario: The answer at first start

- **WHEN** the player chooses "Install updates for me"
- **THEN** `Plugins` holds the updater before the next start

#### Scenario: An updated mod

- **WHEN** a new Pocket Compendium loads
- **THEN** the updater runs that version's update code from the next start on

#### Scenario: A newer loader zip

- **WHEN** the MelonLoader zip carries newer update code than Pocket Compendium does
- **THEN** Pocket Compendium leaves it in place and the updater runs the zip's code

### Requirement: The Updates page holds the answer and a status

The settings window SHALL have an Updates page before About with the three answers of the first-start question in the same words, the first with the help "Pocket Compendium and MelonLoader updates install while the game starts." Above them, a status line SHALL say whether the mod is up to date, a version is out, one is downloaded, or a check or install failed. With "Don't check for updates" there SHALL be no status line.

#### Scenario: Up to date

- **WHEN** the last check found no higher version
- **THEN** the page says "Pocket Compendium 1.0.2 is up to date."

#### Scenario: A version is out

- **WHEN** the answer is "Only tell me about updates" and 1.0.3 is out
- **THEN** the page says "Pocket Compendium 1.0.3 is out." with Install and what changed

#### Scenario: A failed check

- **WHEN** the website could not be reached or its list failed verification
- **THEN** the page says "Couldn't check for updates. Pocket Compendium tries again the next time the game starts."

#### Scenario: A failed install

- **WHEN** a verified file could not be written
- **THEN** the page says "Couldn't install Pocket Compendium 1.0.3." with a Download button

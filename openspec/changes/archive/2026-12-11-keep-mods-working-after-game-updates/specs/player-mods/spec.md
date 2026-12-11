# Spec Delta

## MODIFIED Requirements

### Requirement: The loader download omits generated assemblies

The site's MelonLoader zip SHALL contain the locally patched loader without generated game assemblies. It SHALL also carry Pocket Compendium's updater and its update code, so that its start-up protection works without Pocket Compendium.

#### Scenario: A player downloads the loader

- **WHEN** the player extracts the site's MelonLoader zip
- **THEN** it contains the patched loader, the updater and its update code, and no generated game assemblies

#### Scenario: Loader without Pocket Compendium

- **WHEN** a player installs only the zip and the game moves to an unsupported Unity version
- **THEN** the game starts without mods and shows the dialog for players without automatic updates, and nothing contacts the website

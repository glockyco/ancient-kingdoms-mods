## ADDED Requirements

### Requirement: Market goods come from the game's catalog

The export SHALL read the Milldenn Market's shelves, finds and market-only items from the catalog the game builds from its own data. It SHALL preserve shelf order, weights and duplicate entries. A missing or empty shelf or an item reference absent from the item export SHALL fail the export.

#### Scenario: A boss drop leaves the sundries shelf

- **WHEN** a boss drop table holds an item from the game's sundries list
- **THEN** the exported sundries shelf omits that item, as the game's catalog does

#### Scenario: A market item is missing from the item export

- **WHEN** a catalog item has no exported item record
- **THEN** export fails with the item's name
- **AND** the previous promoted session remains unchanged

### Requirement: Market rule values use game data

The export SHALL take stall positions, the staffing range, trader levels, lot and sale timing, the price multiplier range, lot quantities and find constants from the game. A seeded parity probe SHALL compare the published draw model with the game's own draws and fail on a mismatch. The probe SHALL leave the game's random state and catalog as it found them.

#### Scenario: The game changes a shelf weight

- **WHEN** a new game build changes a shelf weight
- **THEN** the next export records the new weight without a handwritten replacement

#### Scenario: The draw model disagrees with the game

- **WHEN** a seeded game draw selects a different item or quantity than the exported model predicts for that seed
- **THEN** export fails with the seed and both results

## ADDED Requirements

### Requirement: Mobile arrival leaves a visible target

A new spatial selection without an explicit camera SHALL show its marker or meaningful group bounds outside the settled compact drawer and controls.

#### Scenario: Boss deep link

- **WHEN** the Urzak link opens on a phone and its image and drops finish loading
- **THEN** the marker remains visible and the player can expand details and return to it

### Requirement: Camera ownership survives navigation

The map SHALL preserve deliberate camera changes and explicit saved views across late loading and history restoration.

#### Scenario: Shared viewport

- **WHEN** a URL contains an entity and explicit camera position
- **THEN** the saved view is restored and Focus can reveal the target without creating duplicate history

### Requirement: Overview density preserves access

A crowded overview SHALL preserve selected markers, accessible individual results, filters and direct interaction at inspection zoom.

#### Scenario: Dense zone

- **WHEN** a player zooms out, selects a marker by keyboard and zooms back in
- **THEN** the selected marker stays identifiable and the same underlying markers are available without a stacked picker

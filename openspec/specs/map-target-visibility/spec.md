# map-target-visibility Specification

## Purpose

Keep map destinations visible and reachable when details load and the viewport changes.

## Requirements

### Requirement: Mobile arrival leaves a visible target

Navigation to a spatial target through a link or search without an explicit camera SHALL show its marker or meaningful group bounds outside the settled compact drawer and controls.

#### Scenario: Boss deep link

- **WHEN** the Urzak link opens on a phone and its image and drops finish loading
- **THEN** the marker remains visible and the player can expand details and return to it

### Requirement: Camera ownership survives navigation

The map SHALL preserve deliberate camera changes and explicit saved views across late loading and history restoration.

#### Scenario: Select a marker already in view

- **WHEN** a player taps a marker, travel arc or zone on the map or chooses a placement from Markers in view
- **THEN** the map SHALL preserve the current center and zoom through detail loading, expansion, collapse and dismissal
- **AND** Focus on map SHALL remain available for intentional recentering when the drawer covers the target

#### Scenario: Shared viewport

- **WHEN** a URL contains an entity and explicit camera position
- **THEN** the saved view is restored and Focus can reveal the target without creating duplicate history

### Requirement: Overview density preserves access

A crowded overview SHALL draw every enabled marker at its own coordinates with its category color and symbol, including where markers overlap. It SHALL preserve selected markers, accessible individual results, filters and direct interaction at every zoom.

#### Scenario: Dense zone

- **WHEN** a player zooms out, selects a marker by keyboard and zooms back in
- **THEN** the selected marker stays identifiable and the same underlying markers are available without a stacked picker

#### Scenario: Neighboring or coincident map locations

- **WHEN** a press falls on overlapping marker icons
- **THEN** the topmost marker at the pressed pixel opens directly with no intermediate list
- **AND** zooming in exposes nearby placements while the separately opened keyboard list retains all eligible locations

#### Scenario: Shared margins

- **WHEN** a press misses the painted icons but falls inside two extended hit areas
- **THEN** the nearest eligible center wins with paint priority breaking ties
- **AND** a press outside all hit areas cannot activate a nearby point

#### Scenario: First touch near an isolated icon

- **WHEN** the player taps 18 CSS pixels from an isolated marker center on a freshly loaded map
- **THEN** the correct popup opens without a second press
- **AND** panning or pinching over the same location does not select it

#### Scenario: Recognize the selected marker

- **WHEN** a single selected location is also a member of its highlighted group
- **THEN** its badge retains a legible symbol and one primary outline without a second group ring or a tint over the symbol
- **AND** hiding its layer retains a recognizable selection without re-enabling the layer

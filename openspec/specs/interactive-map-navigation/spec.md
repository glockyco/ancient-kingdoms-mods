# Interactive Map Navigation Specification

## Purpose

Defines the interactive map viewport range and its behavior when users zoom beyond the highest available tile level.

## Requirements

### Requirement: Closer map inspection

The interactive map MUST allow users to zoom to level 4 and MUST prevent zoom beyond level 4, including after bounds navigation.

#### Scenario: User zooms into a dense area

- **WHEN** the user selects or focuses an entity and then increases the map zoom
- **THEN** bounds navigation initially fits the entity at no more than zoom level 2
- **AND** the viewport can subsequently reach zoom level 4
- **AND** further zoom input does not move the viewport beyond level 4

### Requirement: Existing tile set remains authoritative

The interactive map MUST use the existing tile zoom range when the viewport is above the highest available tile level.

#### Scenario: User zooms beyond the tile maximum

- **WHEN** the viewport zoom is greater than the highest configured tile level
- **THEN** the map enlarges the highest available tiles
- **AND** the map does not request a new tile level

### Requirement: Non-inertial map pan

The interactive map MUST stop pan motion when the reader releases a mouse or touch drag. The camera MUST NOT continue to move or snap back after the release.

#### Scenario: Reader releases a fast touch swipe

- **WHEN** the reader swipes the map with one finger and lifts the finger
- **THEN** the camera stays at the position where the finger lifted
- **AND** the persisted map position does not change after the release

#### Scenario: Reader releases a mouse drag

- **WHEN** the reader drags the map with the mouse and releases the button
- **THEN** the camera stops at the release position

### Requirement: Map keyboard controls expose focus and names

The map canvas MUST show a clear focus indicator when it accepts keyboard input. Each range-filter thumb MUST expose its own minimum or maximum purpose and a readable value to assistive technology.

#### Scenario: Keyboard focus enters the map

- **WHEN** a visitor tabs to the map canvas
- **THEN** the focused canvas has a visible focus indicator

#### Scenario: Keyboard focus enters a range filter

- **WHEN** a visitor tabs to a monster level or resource tier thumb
- **THEN** assistive technology identifies the filter and whether it controls the minimum or maximum
- **AND** resource tiers expose readable numeric tier values

### Requirement: Map popups retain location and objective details

Quest popups MUST display every required inventory item and identify discovery objectives by their place rather than their notification message. They MUST NOT list the zone-by-zone tracker marks that only guide the quest arrow. NPC popups MUST display known sub-zones. Resource drop rows MUST display exported yield ranges beside their chances. Monster, NPC and quest popups and marker tooltips MUST name the season of a seasonal entity and link to it.

#### Scenario: Delivery quest requires an additional item

- **WHEN** a quest has both gather items and secondary required items
- **THEN** its map popup displays both sets

#### Scenario: Halloween monster with a spawn window

- **WHEN** a visitor opens the popup of a Witch placement
- **THEN** the popup says the Witch appears only during Halloween
- **AND** it still states the 20:00 to 08:00 spawn window

### Requirement: Discovery areas match the game's trigger

A discovery objective with an exported trigger MUST draw the trigger's exact shape, the area the player enters to complete it, as a selectable map overlay with a control that focuses it.

#### Scenario: Discovery has a known area

- **WHEN** a selected quest has an exported discovery trigger
- **THEN** its popup names the place and provides a control to focus the area
- **AND** the map draws the trigger's circle or polygon rather than a point

### Requirement: Visible map zoom controls

The interactive map MUST provide labelled Zoom in and Zoom out buttons on desktop and mobile. Each activation MUST change the map zoom while preserving its current center and MUST respect the existing minimum and maximum zoom levels.

#### Scenario: Zoom in by button

- **WHEN** a reader activates Zoom in below the maximum zoom
- **THEN** the map zoom increases without changing the current center
- **AND** the selected map entity remains selected

#### Scenario: Zoom controls reach a limit

- **WHEN** the map is at its minimum or maximum zoom
- **THEN** the corresponding zoom button is unavailable
- **AND** activating that control cannot move the map beyond the limit

### Requirement: Focusable map region supports keyboard navigation

The map viewport MUST be reachable by keyboard and exposed as a named map region. While that region has focus, Plus or Equal MUST zoom in, Minus MUST zoom out, and arrow keys MUST pan in their indicated directions. These keyboard actions MUST respect the same zoom limits and non-inertial pan behavior as pointer navigation.

#### Scenario: Keyboard user navigates the map

- **WHEN** a reader tabs to the named map region, presses Plus, then presses Right Arrow
- **THEN** the map zooms in and pans right without requiring a pointer
- **AND** the updated viewport is reflected by the map's shareable position

#### Scenario: Map region does not have focus

- **WHEN** a reader presses map navigation keys while focus is outside the map region
- **THEN** the map does not intercept those keys or change its viewport

#### Scenario: Keyboard navigation reaches a zoom limit

- **WHEN** the focused map is at its maximum zoom and a reader presses Plus or Equal
- **THEN** the viewport stays at the maximum zoom

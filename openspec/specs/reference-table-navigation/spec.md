# reference-table-navigation Specification

## Purpose

Keep identity, comparison columns and navigation usable in dense reference tables.

## Requirements

### Requirement: Phone rows preserve comparison context

The default narrow item table SHALL expose the full name, quality and required level without a horizontal pan, with a chosen visible comparison stat taking priority over level.

#### Scenario: Long names

- **WHEN** a reader opens Items at 390px and selects a stat
- **THEN** the name is readable outside the fade and the selected value appears beside it with its heading

### Requirement: Table navigation survives a round trip

Sorting, filters, pagination and explicit column choices SHALL survive supported detail and Back navigation without compromising static row links.

#### Scenario: Filtered item

- **WHEN** a reader finds Iron Ore, opens its detail and returns
- **THEN** the same filtered result is visible and the query survives URL normalization

### Requirement: Long guide sections remain navigable

The Inventory guide SHALL offer a compact keyboard-accessible return to its existing section list without obstructing the text.

#### Scenario: End of a section

- **WHEN** a reader activates the return link without JavaScript
- **THEN** the contents are reachable and the next section can be selected

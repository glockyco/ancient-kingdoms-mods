# browser-data-recovery Specification

## Purpose

Preserve useful page content when browser data fails and allow a safe retry.

## Requirements

### Requirement: Unavailable details remain identifiable

Map pages SHALL distinguish failed detail loads from empty results and offer accessible retry without losing available location information.

#### Scenario: Partial monster

- **WHEN** Urzak’s database fetch fails after the map opens
- **THEN** the summary and detail link remain, unavailable stats and loot are explained and a successful retry restores them without reloading

### Requirement: Failures do not poison a session

The browser SHALL release failed initialization, terminate failed workers and ignore late responses from retired workers.

#### Scenario: Concurrent retry

- **WHEN** two consumers retry after a fatal worker failure
- **THEN** all old requests settle once, one replacement serves both and stale replies cannot change either result

### Requirement: Incomplete catalogs preserve browsing

Items SHALL end the busy state after a failed list load, explain which controls are unavailable and preserve server rows, pagination and URL filters.

#### Scenario: Filtered link on a weak connection

- **WHEN** both preload and mount fail for the iron ore search URL
- **THEN** the reader can still follow item links and retry, and the complete list applies the original filters once

### Requirement: Virtual selections have a recovery path

Failed item and quest deep links SHALL retain the requested identity and offer retry or a way back to browsing.

#### Scenario: Quest lookup fails

- **WHEN** the first map lookup for Kill Urzak fails
- **THEN** the user can retry that quest, and dismissing it prevents a late result reopening the drawer

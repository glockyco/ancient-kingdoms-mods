# map-selection-lifecycle Specification

## Purpose

Reuse selection data while preventing late results from changing a newer selection.

## Requirements

### Requirement: Sequential consumers reuse one model

A map item selection SHALL load its acquisition model once for both locations and popup details, preserving quantities, hidden content rules and direct uses.

#### Scenario: Popup follows highlight

- **WHEN** Iron Ore is resolved and its popup mounts after the highlight completes
- **THEN** both projections use the same result and no second acquisition traversal runs

### Requirement: Latest navigation wins

Only the active selection SHALL update popup, URL, highlights, camera, error or busy state.

#### Scenario: Out of order completion

- **WHEN** a delayed quest resolves after selecting a monster or closing the drawer
- **THEN** the latest view and URL remain unchanged

### Requirement: Retries discard failed work

A rejected or outdated selection SHALL release its data and permit a fresh request.

#### Scenario: Retry after failure

- **WHEN** the first item load fails and retry succeeds
- **THEN** the item loads once more and both projections use the recovered result

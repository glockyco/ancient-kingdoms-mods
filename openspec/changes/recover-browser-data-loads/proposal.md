## Why

Interrupting the database download left Urzak’s static summary visible with no indication that drops were missing. Blocking the item list left the toolbar inert and busy. The search worker already releases failed initialization.

## What Changes

Make incomplete data recoverable in place. Preserve valid static content, filter URLs and selection during retry.

## Capabilities

### New Capabilities

- `browser-data-recovery` — Make incomplete data recoverable in place.

### Modified Capabilities

None.

## Impact

Database worker and client, map initialization and popups, item list loader and table host, browser tests.

## Why

Iron Ore sent 213 worker queries including a repeated sequence of 105 identical SQL and parameter pairs. Pack 100 Arrows sent 145 with 71 repeated. The selection resolver and popup each assemble the same item model.

## What Changes

Share one acquisition model per selection. Keep the latest navigation authoritative.

## Capabilities

### New Capabilities

- `map-selection-lifecycle` — Share one acquisition model per selection.

### Modified Capabilities

None.

## Impact

Map route, resolve-selection.ts, map/acquisition.ts, popup queries and components. Preserve the shared SQLite artifact and existing model semantics.

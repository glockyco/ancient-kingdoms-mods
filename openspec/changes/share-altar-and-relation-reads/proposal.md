## Why

The acquisition boundary is archived. Altar routes still project domain rows locally and the map and detail pages need consistent relation semantics.

## What Changes

Deliver the D7 shared executor with altar overview and detail as its first consumers. Verify capability boundaries and reuse one relation presentation for item and monster drops.

## Capabilities

### New Capabilities

- `shared-relation-reads` — Deliver the D7 shared executor with altar overview and detail as its first consumers.

### Modified Capabilities

None.

## Impact

Route adapters, shared queries and projections, popup and relation components, dependency and manifest tests.

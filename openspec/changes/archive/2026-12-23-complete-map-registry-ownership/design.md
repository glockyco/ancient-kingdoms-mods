## Context

The original registry described selection and decorations while the page and layer builder independently chose what to render. Two popup hosts repeated dispatch and one component loaded data for unrelated families. These paths could disagree about identity, visibility and the selected placement.

## Goals / Non-Goals

**Goals:** Make every retained registry declaration serve a production path and preserve behavior at each selection entry point. Delete declarations that cannot own real behavior.

**Non-Goals:** Route computation and curved portal-arc styling belong to `add-map-wayfinding`. Global search ranking belongs to `global-search`. Mini-maps on detail pages remain outside map scope.

## Decisions

### Selection ownership must preserve two identities

Physical selection strategies own lookup and indexing. A monster marker identifies a spawn. Template navigation can highlight all its spawns, while a placement link preserves the exact spawn. Fishing spots group variants unless an item source restricts eligibility. Positioned NPCs take precedence. Item and quest lookups remain asynchronous and supply their own overrides.

Direct picks preserve the current camera even if a drawer covers the marker. Focus explicitly centers the target. Navigation can fit a target when the link supplies no camera. An explicit camera takes precedence during restoration.

### Popup ownership stays family-specific

One host dispatches both cards and drawers. EntityPopup supplies shared navigation and framing. Family components own content and requests. DeferredDetails coordinates cancellation, retry and optional icons. Monsters keep portrait and stats available if the subsequent altar request fails. Drawer expansion belongs to the title button. Zoom stays over the map within the drawer's focus scope.

### Decoration ownership and ordering

Registry entries identify typed decoration families. The builders in decorations.ts batch shared movement and relation inputs once. The layer composer preserves draw order across owners and reuses precomputed arrays. Portal requirements stay in the popup. The golden layer test checks the complete order.

### Zone visibility and navigation

The Zones control toggles visibility. A selected zone uses `szone`. Obsolete `zone` parameters are ignored and disappear on the next URL write. Monster levels and NPC roles remain independent filters. The shared entity URL builder owns published aliases and query encoding for MapLink and popup links.

### Detail pages deliberately omit a live map

The map component owns database preload, tile warming, dynamic deck.gl import, and view fitting. The database client starts the browser database worker. Embedding it on detail pages would add map-only database, WASM, and graphics work to those pages. A measurement found a 16.1 MiB database, 1.2 MB WASM, and about 1.58 MB deck.gl chunks; remeasure before treating these as current payload sizes. The detail-page `MapLink` opens `/map?entity=…&etype=…` or `/map?szone=…` and map initialization fits selections. A future mini-map, if justified, should use a build-time static crop of `/tiles/{z}/{x}/{y}` rather than the live map runtime.

## Regression checks

Compare family content, ordered links and retry behavior on desktop and mobile. Test off-center picks separately from navigation, including history, dismissal and drawer resizing. Check zone visibility independently from monster levels and NPC roles. Exercise the built renderer with unfiltered layers so optional properties cannot overwrite deck.gl defaults with undefined values.

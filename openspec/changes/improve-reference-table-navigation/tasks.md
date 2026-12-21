## 1. Protect existing behavior

- [x] 1.1 Capture long names, missing values, hidden columns and selected stats at 360, 390, 430 and 1440 pixels. Test filter, sort, pagination, Back and static links before changing rendering.
- [x] 1.2 Implement responsive column priority and fade bounds. Verify touch scrolling, semantic headers and no double rendering of interactive cells.
- [x] 1.3 Reproduce the SvelteKit history warning from the direct `window.history.replaceState` call in `data-table.svelte`. Audit the other writer in `lib/utils/url.ts`, which clears the history state while normalizing Steam links containing `&amp;`. Coordinate with the shallow URL updates in `lib/utils/stat-panel-state.svelte.ts`. Preserve unrelated query keys, hashes, router state and scroll position. Include a shared encoded link and simultaneous stat and filter changes in the regression cases. Check typing, sorting, paging, reload, Back and Forward after following a detail link. Include a filtered URL with JavaScript disabled.
- [x] 1.4 Extend the existing preview test for Items to a pinned name beside a selected stat and a long name at 360 and 430 pixels. Check keyboard focus on both sides of the pinned column and after horizontal scrolling. Retain the desktop fit tests and route-specific wrapping introduced in the design system.

## 2. Verify navigation

- [x] 2.1 Pilot Inventory return links with no script and keyboard focus. Preserve anchor URLs and check narrow viewports with zoom.
- [x] 2.2 Compare dark and light, full and partial loading, no-script rows and a long localized name. Keep the existing entity layout tests passing.

## Items baseline on 21 December 2026

At 360, 390, 430 and 1440 px the default table used 1075, 1090, 1110 and 1214 px within 294, 324, 364 and 1214 px. Twenty rows included Valorathian Minstrel Breastplate and six missing values. Name ascending on page two with Hit Points and Mana selected and Slot hidden included Antlers of the Forest Guardian. At 390 px Hit Points ended at 403 px from the border. Static first and second pages both had 20 rows.

Development logged the router warning on direct history writes. Steam normalization cleared router state and table serialization lost the fragment. The shared shallow replacement now batches same-render changes, preserves the current entry and skips work after navigation away. Obsolete stat keys also caused an error before headings could render. Validate restored fields against the current catalog for both shared and saved filters. Keep partial valid selections and test both origins.

## Verification on 21 December 2026

The phone table stacks independent Name and Quality cells, using the same DOM order on desktop. At 360, 390 and 430 px the required level or first selected stat ends at 255, 285 and 325 px from the outer border, clear of the 40 px fade. The default table still fits at 1440. Static page one and two, selected stats, hidden columns, missing values, long names and Back passed at all four widths. In both themes at 360 a Chromium touch swipe moved the secondary fields while the name stayed pinned. Sorting left the page scroll unchanged. A synthetic long German compound in the existing link label wrapped within the cell with Quality hidden.

Permanent cases tab across the stacked headers, then Hit Points and Mana after scrolling to the far edge. Also checked Steam links, stale stat selection, typing, sorting, paging, reload, Back, Forward, failed and recovered list loading and filtered static links. Unit cases verify one shallow update preserves router state and navigation away cancels a stale batch.

All 11 Inventory sections link to the original section list. Enter, Tab and selection of Backpacks passed at 320 px with and without scripts. Both themes retained keyboard focus on the first contents link at 200% mobile zoom. Keep the pilot local to Inventory pending feedback.

## 1. Protect existing behavior

- [x] 1.1 Capture long names, missing values, hidden columns and selected stats at 360, 390, 430 and 1440 pixels. Test filter, sort, pagination, Back and static links before changing rendering.
- [ ] 1.2 Implement responsive column priority and fade bounds. Verify touch scrolling, semantic headers and no double rendering of interactive cells.
- [ ] 1.3 Reproduce the SvelteKit history warning from the direct `window.history.replaceState` call in `data-table.svelte`. Audit the other writer in `lib/utils/url.ts`, which clears the history state while normalizing Steam links containing `&amp;`. Coordinate with the shallow URL updates in `lib/utils/stat-panel-state.svelte.ts`. Preserve unrelated query keys, hashes, router state and scroll position. Include a shared encoded link and simultaneous stat and filter changes in the regression cases. Check typing, sorting, paging, reload, Back and Forward after following a detail link. Include a filtered URL with JavaScript disabled.
- [ ] 1.4 Extend the existing preview test for Items to a pinned name beside a selected stat and a long name at 360 and 430 pixels. Check keyboard focus on both sides of the pinned column and after horizontal scrolling. Retain the desktop fit tests and route-specific wrapping introduced in the design system.

## 2. Verify navigation

- [ ] 2.1 Pilot Inventory return links with no script and keyboard focus. Preserve anchor URLs and check narrow viewports with zoom.
- [ ] 2.2 Compare dark and light, full and partial loading, no-script rows and a long localized name. Keep the existing entity layout tests passing.

## Items baseline on 21 December 2026

At 360, 390, 430 and 1440 px the default table used 1075, 1090, 1110 and 1214 px within 294, 324, 364 and 1214 px. Twenty rows included Valorathian Minstrel Breastplate and six missing values. Name ascending on page two with Hit Points and Mana selected and Slot hidden included Antlers of the Forest Guardian. At 390 px Hit Points ended at 403 px from the border. Static first and second pages both had 20 rows.

Development logged the router warning on direct history writes. Steam normalization cleared router state and table serialization lost the fragment. The shared shallow replacement now batches same-render changes, preserves the current entry and skips work after navigation away. Obsolete stat keys also caused an error before headings could render. Validate restored fields against the current catalog for both shared and saved filters. Keep partial valid selections and test both origins.

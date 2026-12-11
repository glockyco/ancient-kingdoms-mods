# Tasks

## 1. Export the market

- [x] 1.1 Add `MilldennMarketData` and the pure `MilldennMarketRows` (validation and the draw model on an injected random source) with `MilldennMarketRowsTests`: reference round trip, missing item, empty shelf, duplicate entries, a single-stack quantity cap and empty-find fall-through; `dotnet test tests/DataExporter.Tests` passes
- [x] 1.2 Add `MilldennMarketExporter`: build the game's catalog, read stands, weights, finds and market-only items, declare the literal rule values with citations, run the seeded parity probe that restores `Random.state` and resets the catalog, and register `milldenn_market.json` in `CreateCatalog`; a real `build-tool export --update` writes the file and its manifest entry, and the probe passes
- [x] 1.3 Record the reference to the market file in `skill://export-game-data` only if the registration contract changes; otherwise verify that no document names the file list

## 2. Load and normalise

- [x] 2.1 Add the pydantic models, the `milldenn_market` dataset, the public `market_stalls`, `market_lists`, `market_list_items` and `market_definitions` tables, and the private staging. `uv run pytest tests/test_market.py` covers round trip, a missing file and bad references
- [x] 2.2 Add the `market` method kind, `acquisition_market_details`, `acquisition_providers_market_stalls`, the `market_lot` quantity and yield rules and the normalizer, validation and level hint. Acquisition derivation tests cover a shelf item, a find, a market-only item, an item on two shelves and a single-stack item
- [x] 2.3 Add redaction references, provider columns and position suppression for stalls. `uv run compendium redactions check` explains every new row, and `tests/test_redaction_acquisition.py` passes

## 3. Acquisition model on the website

- [x] 3.1 Add the `market` kind, detail and provider types, queries, fingerprints and the `market` probability rule with a `lot` event, the no-purchase assumption and the expected-hours scenario; `model.test.ts` covers the chance formulas, empty-find fall-through and the price and quantity rules
- [x] 3.2 Wire item sources, the source summary, the source type, obtainability ordering, map popups and the meta description; `model.db.test.ts` checks Ferryman's Knot and a shelf item against the built database

## 4. Reader-facing surfaces

- [x] 4.1 Compare the item-page row, the zone section and the mechanics page layout and wording through `skill://compare-options`, and record the approved variants
- [x] 4.2 Build the item-page "Milldenn Market" table with map links to the stalls; the item-page test and a browser check on Ferryman's Knot and a two-shelf item pass. No item is on two lists in 0.10.7.0, so the browser check covered Ferryman's Knot and Iron Ore, and the acquisition tests cover the two-shelf case
- [x] 4.3 Build `/mechanics/milldenn-market` with source citations, register it in navigation, sections and the sitemap manifest, and add its `.db.test.ts`; `discoverability.test.ts` and a browser check pass
- [x] 4.4 Build the Crescent Coast market section; a browser check shows it with working links
- [x] 4.5 Add the market-stall marker group, map search and selection wiring; the marker-registry, golden, selection and viewport tests pass, and a browser check shows eight stalls with staffing tooltips
- [x] 4.6 Link the new page from the NPC Adventurers page, check the judged "Milldenn" search query, and run `uv run compendium citations check`

## 5. Integration

- [ ] 5.1 Rebuild the database, run the website type check, the acquisition, map and mechanics test suites and the release gate in `CONTRIBUTING.md`, and confirm each spec scenario in the browser

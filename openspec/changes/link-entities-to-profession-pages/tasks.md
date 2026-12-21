## 1. Link gathering resources

- [x] 1.1 Add Herbalism, Mining, and Radiant Seeker links beside the Fishing conditional in `website/src/routes/gather-items/[id]/+page.svelte`, using loader flags at `+page.server.ts`; verify representative plant, mineral, spark, and fishing pages show every applicable destination in static HTML.
- [x] 1.2 Check resource headers at 1440×900 and 390×844 with JavaScript disabled; verify the badges wrap without hiding the existing map link or tier data.

## 2. Link crafted outputs

- [x] 2.1 Derive a deduplicated profession destination list from `sources.recipes` in `website/src/routes/items/[id]/+page.server.ts`, using `recipe_type` and `station_type` already projected by `website/src/lib/server/item-sources.ts`; verify alchemy, scribing, cooking, mixed-source, and ordinary crafting outputs against database-backed examples.
- [x] 2.2 Render the derived Alchemy, Scroll Mastery, and Cooking links next to the existing Fishing badge in `website/src/routes/items/[id]/+page.svelte`; verify recipe links remain available and plain crafting gets no fabricated profession.
- [x] 2.3 Check item headers and recipe navigation in the actual browser at 1440×900 and 390×844, including a multi-recipe output and an ordinary crafting-only output; verify relevant links remain readable without JavaScript and each distinct profession appears once.

## 3. Verify every eligible resource

- [x] 3.1 Derive the expected resource-to-profession set from verified flags for all released resources. Compare static links and hydrated navigation, including mixed and ineligible fixtures.
## Evidence from 20 December 2026

Compared resource header links with the game data flags for all 49 rows and their 53 published paths including fishing aliases. Chromium checked dark 390 × 844 and 1440 × 900 with JavaScript disabled and enabled. Unit tests cover mixed and ineligible flags. Crafted item headers are separate work.

## Crafted output baseline on 21 December 2026

The public database has 46 Alchemy, 40 Cooking and 10 Scribing outputs, one method per output in each family. Another 112 ordinary crafting recipes serve 107 outputs. The five repeated outputs are Venom Arrow variants, each with two ordinary crafting routes. None of the live outputs exercise multiple profession families. Use a fixture for that case and the real repeated arrows to check deduplication and absence of an invented profession. Derive destinations from the delivered item. Pack 100 Arrows declares a pack and produces Arrow. Keep Fishing independent of crafting.

## Candidate verification on 21 December 2026

Compared 208 public recipe outputs with rendered headers. All 96 specialist recipes linked the expected profession. The 112 ordinary recipes added no profession. The Lastlight recipe action remains withheld because of incomplete public evidence. Checked both Venom Arrow material paths, ordinary crafting, the three professions and declared versus delivered packs without scripts at 390 and 1440 pixels. Mixed profession output is covered by a fixture because the candidate has no live example.

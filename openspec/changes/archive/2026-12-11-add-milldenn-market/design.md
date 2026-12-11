# Design

## Context

See proposal.md for the motivation. The game code that defines the market is `MilldennMarketGoods.cs` (catalog and draw), `MilldennMarketLot.cs` (lot and sale timing), `AmbientAdventurer.cs` (stall behaviour, calls and purchase) and `AmbientWorldPopulation.cs` (stands, staffing and trader levels). `.local/research/2026-12-11-milldenn-market/integration-map.md` lists every file the change touches.

The draw, per stall:

1. **Find pre-roll.** `p = 1 - exp(-dt / 35100)`, where `dt` is the seconds since the stall's previous draw, capped at 300 and 240 for the first draw. A uniform value below `p` draws from the boss-accessory finds. A value below `1.25 p` draws from the market-only items. A draw from an empty list falls through to the shelves.
2. **Shelf pick.** A weighted pick among shelves with items. The weights are 13, 14, 7, 11, 4, 13, 11, 1, 15 and 11, for potions, plants, ores, gems, equipment of quality 0 to 3, provisions and sundries.
3. **Item pick.** A uniform pick from the shelf that skips the stall's last five items when it can.
4. **Quantity.** A quantity range set by the shelf's category, capped at the item's stack size.
5. **Price.** `ceil(buyPrice * quantity * U{200..500} / 100)`.

An unsold lot stays 180 to 300 seconds. A sold lot leaves the stall empty for 120 to 300 seconds.

## Goals / Non-Goals

**Goals:** publish exactly what the game can offer, with chances that keep the draw process and state their assumptions. Data that the game computes is exported, never restated.

**Non-Goals:**
- Tracking live lots.
- Pocket Compendium map pins for stalls.
- Modelling how players' purchases shorten `dt`, beyond naming the no-purchase assumption.

## Decisions

### Export the catalog the game builds

The exporter calls `MilldennMarketGoods.ResetCatalog()` and then `BuildCatalog(GameManager.singleton.elitesBosses)` through the IL2CPP bindings. It reads the returned shelves and the static `finds` and `marketFinds` lists, then resets the catalog again so that the game rebuilds it on its next draw. A live check confirmed that the bindings expose these members, `weights` and `AmbientWorldPopulation.marketStands` (shelf sizes 27, 22, 5, 27, 28, 55, 19, 16, 87 and 33, with 16 finds and 20 market-only items).

*Alternative:* restate the named lists and folder filters in the pipeline. Rejected, because the boss-drop and quest-gear exclusions depend on runtime data and would drift.

Values the game holds only as literals in method bodies have no field to read: the quantity ranges, the 200 to 500 percent multiplier, the lot timing, the find constant and the 1.25 factor. The exporter declares them in one model class, with a citation to each literal. The parity probe below fails whenever one of them stops matching the game.

### Prove the model with the game's own random stream

The draw uses `UnityEngine.Random`, which cannot be passed in. The probe saves `Random.state` and calls `InitState(seed)`. It then runs the game's `Draw` for a fresh stall with a fixed `now`, and records the category, item, quantity and gold. Next it resets the stall and calls `InitState(seed)` again. The pure model in `MilldennMarketRows` then draws from the exported data and takes its random values from `UnityEngine.Random` in the game's call order. Last, the probe restores the saved state and resets the catalog. A mismatch names the seed and both results. This checks the exported data and the call order without reimplementing Unity's generator.

*Alternative:* sample many draws and compare frequencies. Rejected, because the spec forbids inferring chances from samples, and a sample can't prove an exact weight.

### One method per item and list

Each pair of an item and a list (a shelf, the finds or the market-only items) becomes one `market` method. Its detail table, `acquisition_market_details`, records the list, the category and the multiplicity of the item in that list. An item on two shelves keeps two methods, because the quantity and price differ. Its providers are the eight stalls, in a new `acquisition_providers_market_stalls` table. The stalls are public `market_stalls` rows with position, zone `crescent_coast`, sub-zone Milldenn and staffing probability.

### Price and quantity rules

- The cost group uses phase `purchase` and a new quantity rule, `market_lot`. Its single gold input holds the item's buy price per unit. The rule means total gold is `ceil(buy * quantity * multiplier)` with the multiplier from the market rules table.
- The output uses a new yield rule, `market_lot`: `min(maxStack, uniform_inclusive(min, max))`.
- Both rules are added to the schema CHECKs and to the website's rule list.

*Alternative:* store the min and max total price as input amounts. Rejected, because it loses the link between quantity and price, and the per-unit price becomes wrong.

### Market chance rule

`rules.ts` gains a `market` rule.

- **Per-lot chance at a staffed stall:** `(1 - 1.25 E[p]) * w_s / W * k / n_s` for a shelf, `E[p] * k / n_f` for a find and `0.25 E[p] * k / n_m` for a market-only item. `W` sums only the weights of shelves with items, `k` is the item's multiplicity in the list, and `E[p]` averages `p(dt)` over `dt` uniform on 180 to 300 seconds, which is the no-purchase assumption. If a find list is empty, its share moves to the shelves.
- **Expected market hours until a lot offers the item:** `1 / (P_lot * (3600 / E[dt]) * E[staffed stalls])`. `E[staffed stalls]` is 6.5 for a uniform 5 to 8.

The event is `lot`, and the result carries both assumptions. Skipping the last five items does not change the long-run share by symmetry. Pages state the assumptions only as far as a player acts on them: the wait counts time while the market is open, if nobody buys the lots first.

### Surfaces

- **Item page:** a "Milldenn Market" relation table after every other source, because a random lot is the least reliable way to get an item, whose map link targets the stalls. Map popups, `meta-description.ts` and `item-source-summary.ts` gain the market source.
- **Mechanics page:** a new `/mechanics/milldenn-market` page, with a server load from the market tables and a `.db.test.ts`. Sections: How It Works with a map crop of the fountain square and numbered stalls, then What They Sell: a finder, Rare Finds and Shelves. Every item is in the HTML, and the finder narrows every list, as Bloodline Compendium's zone finder does. Folded shelves were rejected because they hide items. It is registered in `mechanics.ts` and `mechanics-sections.ts`, with a sitemap fingerprint case. The map crop is a pipeline visual asset, like the shrine maps.
- **Zone page:** a short Milldenn Market section on `/zones/[id]` when the zone has market stalls, beside Regional Events: one paragraph, a link to the mechanics page and a map button.
- **Map:** a `market_stalls` marker group, modelled on `houses`. Stalls form a map-only entity family that is searchable in map search and stays out of the palette. Selecting a stall highlights all stalls, so every map link to the market shows the whole market.

## Risks / Trade-offs

- **[Risk]** The probe's call order assumption breaks when the game reorders its random calls. → The probe fails loudly with the seed, which is the intended signal.
- **[Risk]** The catalog needs the bestiary list, which is empty before world entry. → The exporter requires a non-empty `elitesBosses` and fails otherwise. The export already runs in the world.
- **[Risk]** The no-purchase assumption overstates the wait at a busy market. → The assumption is stated next to every chance and wait.
- **[Trade-off]** About 360 new methods enlarge item pages that already have many sources. → The market row sits below the vendor and drop rows, which are cheaper.

## Migration Plan

The change ships with the 0.10.7.0 data publication. Rolling back means reverting the commits and rebuilding, because no persisted user data depends on it.

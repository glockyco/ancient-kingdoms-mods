# Proposal

## Why

Game 0.10.7.0 opens a market in Milldenn. Five to eight traders sell one randomly drawn lot at a time, and 20 new epic items can only be bought there. The compendium has no way to describe a randomly stocked trader, so these 20 items show no source. More than 300 other items gain a source that no page mentions, at prices and chances that players can't see in the game.

## What Changes

- **Export the market from the running game.** The game builds the trader catalog from its own data: named item lists, resource folders, quest-gear exclusions and boss drop tables. The export reads that catalog instead of restating it: the shelves, their weights and lot quantities, the boss-accessory finds, and the market-only items. It also exports the stand positions, the staffing range, the trader levels, the lot timing, the price multiplier range and the find-chance constants. A seeded parity probe checks the published draw model against the game's own draw.
- **Add a `market` acquisition method.** Every item a trader can sell gets a Milldenn Market method. Its providers are the eight stalls, each with its chance of being staffed. Its cost is the item's buy price under the lot price rule. Its output is the lot quantity, capped at the item's stack size. Its chance is the long-run share of lots at a staffed stall that offer the item. The method keeps the weighted shelf pick, the time-based find pre-roll and the market-only share instead of flattening them into independent rolls.
- **Show the market on item pages.** Each item a trader sells gets a "Milldenn Market" row under Sources. The row gives the lot size, the price range, the per-lot chance with its assumptions, an expected wait at the market, and a map link to the stalls. Map item popups and page descriptions gain the same source.
- **Add a Milldenn Market mechanics page.** It explains traders and stalls, lots and their timing, how to buy, prices, the shelves with their full stock, rare finds and market-only items with chances and expected waits, and when the market runs. Mechanics navigation and site search list it.
- **Add a market section to the Crescent Coast zone page.** Milldenn is a part of Crescent Coast, not a zone of its own. The section summarises the market and links the mechanics page and the stalls on the map.
- **Show market stalls on the interactive map** as their own marker group. Map search finds them, and an item's map view highlights them.
- **Correct the ambient adventurer level range** where the market changes it. Market traders roll level 10 to 50, while other ambient adventurers roll 1 to 50.

## Capabilities

### New Capabilities

- `milldenn-market`: how the compendium explains the Milldenn Market's traders, lots, prices, stock and chances, and where it publishes them.

### Modified Capabilities

- `item-acquisition`: adds the market draw as a roll process with its own event, assumptions and price rule.
- `game-data-export`: the market catalog and rule values come from the game's own catalog build and constants.
- `item-detail-page`: an item a trader sells names its Milldenn Market source with lot, price and chance.

## Impact

- **DataExporter:** a new market exporter, model, parity rows and tests, and a new `milldenn_market.json` output.
- **Pipeline:** a new market dataset and tables, a `market` method kind with its detail, stall provider, `market_lot` price and yield rules, redaction references and tests.
- **Website acquisition model:** the new kind, the market probability rule, item sources, popups, meta descriptions and fingerprints.
- **Website pages:** the item page, the Crescent Coast zone page, a new mechanics page, map markers, map search and the sitemap.
- **Pocket Compendium:** no change. It has no item-source surface.

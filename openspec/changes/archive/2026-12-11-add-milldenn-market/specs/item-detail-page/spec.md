## ADDED Requirements

### Requirement: A market good names its Milldenn Market source

An item a market trader can sell SHALL show a Milldenn Market relation table after every other source, because a random lot is the least reliable way to get an item, with one row for each list that holds it. The title SHALL count rows only when there is more than one. A row SHALL give the list, the average wait, the chance per lot, the lot price range and the lot quantity, in that order, so a phone shows the list and the wait without scrolling. A note above the table SHALL say that traders sell one random lot at a time, that the wait is an average counting only time a player spends in Crescent Coast, and that a single wait can be much shorter or longer. The list SHALL link its place on the mechanics page, and the row SHALL link the market stalls on the map.

#### Scenario: A market-only item

- **WHEN** a player opens the Ferryman's Knot page
- **THEN** Sources holds a Milldenn Market row with a lot of one, a price of 7,200 to 18,000 gold, its chance per lot and its expected wait
- **AND** the row links the Milldenn Market page and the stalls on the map

#### Scenario: An item on two shelves

- **WHEN** an item is on both the plant shelf and the sundries shelf
- **THEN** Sources shows one row per shelf, each with that shelf's quantity, price and chance

## ADDED Requirements

### Requirement: A market good names its Milldenn Market source

An item a market trader can sell SHALL show a Milldenn Market row under Sources for each list that holds it. The row SHALL give the lot quantity, the price range, the chance per lot with its assumptions and the expected market hours until a lot offers the item. It SHALL link the mechanics page and the market stalls on the map.

#### Scenario: A market-only item

- **WHEN** a player opens the Ferryman's Knot page
- **THEN** Sources holds a Milldenn Market row with a lot of one, a price of 7,200 to 18,000 gold, its chance per lot and its expected wait
- **AND** the row links the Milldenn Market page and the stalls on the map

#### Scenario: An item on two shelves

- **WHEN** an item is on both the plant shelf and the sundries shelf
- **THEN** Sources shows one row per shelf, each with that shelf's quantity, price and chance

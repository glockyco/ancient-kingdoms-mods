## Purpose

Explain the Milldenn Market's traders, lots, prices, stock and chances from exported game data, so players can find what the market sells and how long they would wait for it.

## ADDED Requirements

### Requirement: Market coverage precedes the game-version publication

The compendium SHALL publish the Milldenn Market mechanics page, the market section of the Crescent Coast zone page and the market item sources before it advertises coverage of game 0.10.7.0. Mechanics navigation and site search SHALL discover the page by the name "Milldenn Market".

#### Scenario: Publishing the updated compendium

- **WHEN** the site publishes coverage of 0.10.7.0
- **THEN** the mechanics page exists, the Crescent Coast page holds a market section that links it, and each market-only item names the market as its source

#### Scenario: Searching for the market

- **WHEN** a player searches for "Milldenn Market"
- **THEN** the mechanics page is a result

### Requirement: Traders and stalls are explained from exported data

The mechanics page SHALL state the stall count range, the chance that each stall is staffed, the trader level range, that a killed trader is replaced, and that the market runs only while a player is in Crescent Coast. It SHALL show the stalls on a map.

#### Scenario: Reading who sells

- **WHEN** a player reads the traders section
- **THEN** it states that five to eight of eight stalls are staffed, that the first five are always staffed and the others three, two and one time in four, and that traders are level 10 to 50

### Requirement: Lots, timing and buying are explained

The page SHALL explain that each trader offers one lot at a time, how long a lot stays, the empty time after a sale, how often traders call their lots, and the conditions for buying.

#### Scenario: A lot sells

- **WHEN** a player reads what happens after a purchase
- **THEN** the page states that the stall stays empty for two to five minutes and then draws a new lot

#### Scenario: Buying is refused

- **WHEN** a player reads the buying conditions
- **THEN** the page states the range to the trader, that the player must be idle and out of combat, and that the lot needs inventory space

### Requirement: Prices follow the game's lot price rule

The page SHALL state that a lot costs its item's buy price times its quantity times a random 200 to 500 percent, rounded up to whole gold. It SHALL NOT present one fixed price.

#### Scenario: Pricing a stack

- **WHEN** a player reads the price of a three-item lot of an item that costs 10 gold
- **THEN** the page's rule gives 60 to 150 gold

### Requirement: Stock is listed by shelf with its share of lots

The page SHALL list each shelf with its name, its share of regular lots, its lot quantity and every item it holds. Shares SHALL count only shelves with items, and an item on two shelves SHALL appear on both.

#### Scenario: Reading the gem shelf

- **WHEN** a player reads the gem shelf
- **THEN** it shows the shelf's share of regular lots, a quantity of one to three, and links to each gem it holds

### Requirement: Rare finds state their chances and expected waits

The page SHALL list the boss-accessory finds and the market-only items. For each list it SHALL give the per-lot chance under its stated timing assumption, and an expected wait in market hours for the list and for one item. It SHALL state that stalls only draw while the market runs.

#### Scenario: Waiting for a market-only item

- **WHEN** a player reads the market-only list
- **THEN** it gives the per-lot chance of any market-only item, the expected hours for the market to offer one, and the expected hours for one named item
- **AND** it names the assumptions: lots that nobody buys, and the expected number of staffed stalls

### Requirement: The Crescent Coast page shows the market

The Crescent Coast zone page SHALL hold a Milldenn Market section that summarises traders, lots and prices, links the mechanics page and links the stalls on the map.

#### Scenario: Opening Crescent Coast

- **WHEN** a player opens the Crescent Coast page
- **THEN** a Milldenn Market section links the mechanics page and the market stalls on the map

### Requirement: Market stalls are a map marker group

The interactive map SHALL show the eight stalls as one marker group with its own control, and map search SHALL find it. A stall's tooltip SHALL give its chance of being staffed.

#### Scenario: Turning on market stalls

- **WHEN** a player turns on the market stall group
- **THEN** eight markers appear around the Milldenn fountain, each naming how often it is staffed

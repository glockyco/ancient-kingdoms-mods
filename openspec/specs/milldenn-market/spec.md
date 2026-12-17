# milldenn-market Specification

## Purpose

Explain the Milldenn Market's traders, lots, prices, stock and chances from exported game data, so players can find what the market sells and how long they would wait for it.

## Requirements

### Requirement: Market coverage precedes the game-version publication

The compendium SHALL publish the Milldenn Market mechanics page, the market section of the Crescent Coast zone page and the market item sources before it advertises coverage of game 0.10.7.0. Mechanics navigation and site search SHALL discover the page by the name "Milldenn Market".

#### Scenario: Publishing the updated compendium

- **WHEN** the site publishes coverage of 0.10.7.0
- **THEN** the mechanics page exists, the Crescent Coast page holds a market section that links it, and each market-only item names the market as its source

#### Scenario: Searching for the market

- **WHEN** a player searches for "Milldenn Market"
- **THEN** the mechanics page is a result

### Requirement: The page explains the market in player terms

The mechanics page SHALL open with how the market works: it is open only while a player is in Crescent Coast, five to eight traders stand at its stalls, the always staffed stalls, that each trader offers three to five lots at once, how often the trader restocks, that a sold lot stays gone until then, that a player talks to a trader to buy, and the lot price as multiples of the item's normal price. It SHALL show the stalls on a map cropped from the world screenshot and link them on the interactive map. Trader levels, buying range, combat conditions and call timing SHALL stay out of the page text.

#### Scenario: Reading how it works

- **WHEN** a player reads How It Works
- **THEN** it states that five to eight traders stand at the stalls, that stalls 1 to 5 always have one, that each offers 3 to 5 lots at once, and that the trader restocks every 3 to 5 minutes
- **AND** a map shows the numbered stalls around the fountain

### Requirement: Prices follow the game's lot price rule

The page SHALL state that a lot costs 2 to 5 times the item's normal price, that a dungeon find costs 20 times its normal price, and show one worked example from the data. Every listed item SHALL show its lot price range. The page SHALL NOT present one fixed price.

#### Scenario: Pricing a stack

- **WHEN** a player reads the price of a three-item lot of an item that costs 10 gold
- **THEN** the page's rule gives 60 to 150 gold

### Requirement: Rare finds come before the shelves

The page SHALL list the boss equipment finds, the Temple of Valaark and Old Valorath equipment finds and the market-only items before the shelves, and state that a restock with a find has no other equipment, each item with its lot price. For each list it SHALL give the average wait for any of its items and for one item, counting only time the market is open, if nobody buys the lots first.

#### Scenario: Waiting for a market-only item

- **WHEN** a player reads the market-only list
- **THEN** it gives the average wait for any market-only item and for one in particular

### Requirement: Stock is listed by shelf and every item can be found

The page SHALL state that a restock takes at most one lot from each shelf group, the equipment shelves forming one group, and that epic equipment is only ever the first lot. It SHALL list each shelf with its name, its chance per restock, its lot quantity and every item it holds, each with its lot price. Chances SHALL count only shelves with items, and an item on two shelves SHALL appear on both. Every item SHALL be in the page's HTML. A finder SHALL narrow the rare lists and the shelves to the items whose names match.

#### Scenario: Reading the gem shelf

- **WHEN** a player reads the gem shelf
- **THEN** it shows the shelf's chance per restock, a quantity of one to three, and links to each gem it holds

#### Scenario: Finding an item

- **WHEN** a player types part of an item's name into the finder
- **THEN** only the lists that hold a matching item stay, each showing only its matching items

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

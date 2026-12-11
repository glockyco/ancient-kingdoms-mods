## ADDED Requirements

### Requirement: Market lots keep the game's draw process

A Milldenn Market method SHALL compute an item's chance per lot drawn at a staffed stall from the find pre-roll, the market-only share of that pre-roll, the weights of the shelves that hold items, and the item's count on each shelf. It SHALL state the timing assumption that sets the pre-roll. It SHALL NOT treat shelves or items as independent rolls.

#### Scenario: A regular shelf item

- **WHEN** an item appears once on a shelf of 27 items
- **THEN** its chance per lot is the chance that no find occurs, times that shelf's weight over the total weight of shelves with items, divided by 27

#### Scenario: A market-only item

- **WHEN** an item is one of 20 market-only items
- **THEN** its chance per lot is a quarter of the find pre-roll chance divided by 20
- **AND** the display names the event as one lot at a staffed stall, assuming nobody buys the earlier lots

#### Scenario: The find list is empty

- **WHEN** the game would fall through to the shelves because a find list is empty
- **THEN** the shelf chances include that fall-through rather than losing the pre-roll's share

### Requirement: Market prices and quantities follow the lot rule

A Milldenn Market method SHALL express its cost as the item's buy price under the lot price rule, and its output as a uniform lot quantity capped at the item's stack size. Consumers SHALL show the price as a range and SHALL NOT present a single purchase price.

#### Scenario: A fishing rod on the sundries shelf

- **WHEN** a single-stack item is drawn from a shelf whose lots hold one to three items
- **THEN** its lot always holds one item, priced at two to five times its buy price

#### Scenario: A plant bundle

- **WHEN** a plant lot holds three to nine items
- **THEN** its price range runs from twice the buy price of three items to five times the buy price of nine

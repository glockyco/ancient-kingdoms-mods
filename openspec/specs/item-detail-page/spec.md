# item-detail-page Specification

## Purpose

Defines what an item detail page shows and in what order, so a player can see what an item is, where to get it and what it is for, with each fact stated once and no layout gaps.

## Requirements

### Requirement: The page opens with the tooltip beside the item's facts

An item page SHALL open with the in-game tooltip and one list of the item's facts side by side, both ending at the same height. An item without a tooltip SHALL show the fact list across the full width. On a narrow screen the tooltip SHALL come first and the fact list below it. A fact whose value is a list of names SHALL keep the label-and-value row of the other facts and put one name on each line, as the Primal Fatecharm's Bosses row does, so the card's rows line up.

#### Scenario: A weapon page on a desktop screen

- **WHEN** a player opens Abyssal Tidehammer on a desktop screen
- **THEN** its tooltip and its fact list share the first row
- **AND** both end at the same height

#### Scenario: An item without a tooltip

- **WHEN** a player opens an item that has no tooltip, such as Cinderchant Armor Bonus Set
- **THEN** the fact list spans the full width and no empty tooltip column is reserved

#### Scenario: A phone screen

- **WHEN** a player opens an item page on a phone
- **THEN** the tooltip comes first, then the fact list, then the remaining sections in the desktop order

### Requirement: A stat is shown once

A stat the tooltip lists, through its placeholder or as a typed stat line with the stat's exact value, SHALL be shown only by the tooltip. Every other nonzero stat SHALL be listed in the fact list under a heading stating that the tooltip's stat list does not include it. An item without a tooltip SHALL list all its stats, except an armor set bonus entry, whose stats are the bonuses its set section shows.

#### Scenario: A stat the tooltip describes only in words

- **WHEN** a player opens Cinderchant Chestplate, whose tooltip describes Cinderchant Tempo without a number and whose Haste is 10%
- **THEN** the fact list shows Haste +10% under the heading for stats the tooltip's stat list does not include

#### Scenario: A stat the tooltip omits

- **WHEN** a player opens Cindersoul Sash, whose tooltip does not mention its 250 Mana
- **THEN** the fact list shows Mana +250

#### Scenario: Every stat is in the tooltip

- **WHEN** a player opens Abyssal Tidehammer, whose template has a placeholder for each of its stats
- **THEN** the page lists none of those stats outside the tooltip

#### Scenario: A stat line typed into the template

- **WHEN** a player opens Great Amethyst of Warding, whose template types "+10 Magic Resist" and whose Magic Resist is 10
- **THEN** the page lists no Magic Resist outside the tooltip

#### Scenario: A number inside an effect's description

- **WHEN** a player opens Advisor Robe, whose tooltip says its effect increases magic and poison resistance by 15
- **THEN** the fact list shows Magic Resist +15 and Poison Resist +15

### Requirement: Unused fields are not presented as stats

A field the game never applies to the item SHALL NOT be shown. A pickaxe, shovel or fishing rod SHALL NOT show an attack delay, because those tools cannot be equipped as weapons.

#### Scenario: A fishing rod

- **WHEN** a player opens Bamboo Fishing Rod
- **THEN** the page shows no Attack Delay

### Requirement: Sections follow the opening row in a fixed order at full width

After the opening row, every section SHALL span the full width, one below another. Sections describing what the item does SHALL come first, then sources, then uses. No two sections SHALL share a row.

#### Scenario: A material with sources and uses

- **WHEN** a player opens Arcane Essence
- **THEN** Dropped by appears above Used in Recipes, which appears above Required for Quests
- **AND** each section spans the full width

#### Scenario: A consumable

- **WHEN** a player opens Cold Dwarven Beer
- **THEN** Use Effects appears above Sold by

### Requirement: Relationship sections state their size

Each section listing sources or uses SHALL show its number of entries in its title.

#### Scenario: A treasure map

- **WHEN** a player opens Broken Map
- **THEN** the Dropped by title states how many monsters drop it

### Requirement: Long relationship lists are paged

A relationship list SHALL show at most ten rows at a time and offer the remaining rows on further pages. The first page SHALL be present in the page's static HTML. A list of ten rows or fewer SHALL show no paging controls.

#### Scenario: More than ten sources

- **WHEN** a player opens an item with more than ten drop sources
- **THEN** the first ten rows show, with controls to reach the rest

#### Scenario: Ten or fewer sources

- **WHEN** an item has at most ten drop sources
- **THEN** all rows show and no paging controls appear

### Requirement: Rows link to the map where the map can show them

A relationship row SHALL offer a map link when the map can show its monster, NPC, altar, chest, portal, gathering resource or quest for this item, using the same visible locations as the item's own map link. A row whose locations are suppressed or absent SHALL offer no map link.

#### Scenario: A monster in a mapped zone

- **WHEN** a player reads Dropped by on Arcane Essence
- **THEN** each monster row offers a map link

#### Scenario: A monster in a position-suppressed zone

- **WHEN** a player reads Dropped by on Broken Map
- **THEN** the rows for monsters in Temple of Valaark offer no map link

### Requirement: A workstation names its recipes and world placements

A placeable workstation's fact list SHALL state how many recipes it offers, linking the recipe list filtered to its recipe type. The page SHALL list the world stations of that type in a "Placed in the World" relation table with Town, Zone and map columns.

#### Scenario: Craft Station

- **WHEN** a player opens the Craft Station page
- **THEN** Basic Information shows "Recipes: 111 crafting", linking the crafting recipes, and Placed in the World lists the eight world Craft Stations by town and zone

### Requirement: A furniture page names its house-panel source

An item the house panel sells SHALL show "Furniture" as its type. Its Sources SHALL say it is bought and placed through the house panel for its price at a house the account owns. Its Mechanics SHALL hold one line for every piece that links the housing page's furniture list.

#### Scenario: Stool

- **WHEN** a player opens the Stool page
- **THEN** Sources reads "Buy and place this furniture through the house panel for 100 gold while at a house owned by your account." and Mechanics reads "Place it in a house your account owns. See what each piece of furniture does."

### Requirement: Source rows name their zones

Each drop row SHALL name the zones of the placements that carry the drop, so that two chances for one monster in different zones are attributed to their zones. Each gathering row SHALL name every zone that holds the resource, and a fishing row the zone of its spot. A row with no placed source SHALL name no zone rather than a guessed one.

#### Scenario: One monster, two zones, two chances

- **WHEN** a player opens Black Pearl, which Fire Templars drop at 10% in Despair and at 1% in Molten Sanctuary
- **THEN** the 10% row names Despair and the 1% row names Molten Sanctuary

#### Scenario: A drop limited to one of a monster's zones

- **WHEN** a player opens Ashen Key Shard, which Fire Templars drop only in Molten Sanctuary
- **THEN** its Fire Templar row names Molten Sanctuary only

#### Scenario: A resource found in several zones

- **WHEN** a player reads Gathered from on Black Pearl
- **THEN** the Beryllium Ore row names Abandoned Mines, Despair, The Molten Summit and Vault of the Vanished

### Requirement: A phone shows each row's name and number

On a phone, a relationship table whose second column is a number SHALL show each row's name and that number without scrolling sideways. Further columns MAY scroll.

#### Scenario: Drops on a phone

- **WHEN** a player reads Dropped by on Black Pearl on a 390 pixel wide screen
- **THEN** each row shows the monster and its chance in full before any scrolling

### Requirement: Set pieces state their set once outside the tooltip

A set piece SHALL describe its set in one section that links the pieces, the set bonuses and the set's own page. The fact list SHALL NOT repeat the set as a separate fact.

#### Scenario: A set piece

- **WHEN** a player opens Cinderchant Boots
- **THEN** one section names Cinderchant Regalia with links to its pieces and bonus skills
- **AND** the fact list has no Set Bonus row

### Requirement: Armor set bonus entries present a set, not an augment

An armor set bonus entry SHALL NOT show a quality badge, augment socketing rules or a no-known-source notice. It SHALL show the set's pieces and bonuses.

#### Scenario: A set bonus entry

- **WHEN** a player opens Cinderchant Armor Bonus Set
- **THEN** the page shows its pieces and bonuses
- **AND** shows no quality badge, no augment rules and no source notice

### Requirement: A recipe item names what it teaches

A recipe item SHALL link the item its recipe makes, with the recipe's level and materials.

#### Scenario: A potion recipe

- **WHEN** a player opens Cold Resistance Potion Recipe
- **THEN** the page links Cold Resistance Potion with the recipe's level and materials

### Requirement: Links name their destination

Every link on the page SHALL have visible text naming its destination. A link SHALL NOT be an icon alone.

#### Scenario: A recipe that uses the item

- **WHEN** a player reads Used in Recipes on Arcane Essence
- **THEN** the link to the Magic Resistance Potion recipe is named in text

### Requirement: The page does not repeat a section's explanation

A mechanics note SHALL NOT restate an explanation another section of the same page gives.

#### Scenario: A socketable augment

- **WHEN** a player opens Great Amethyst of Warding, which has a How to Use section on socketing
- **THEN** no mechanics note repeats the socketing explanation

### Requirement: A market good names its Milldenn Market source

An item a market trader can sell SHALL show a Milldenn Market relation table after every other source, because a random lot is the least reliable way to get an item, with one row for each list that holds it. The title SHALL count rows only when there is more than one. A row SHALL give the list, the average wait, the chance per restock, the lot price range and the lot quantity, in that order, so a phone shows the list and the wait without scrolling.

#### Scenario: Reading a market source

- **WHEN** an item offers a Milldenn Market source
- **THEN** a note above the table SHALL say that traders restock every few minutes with a few random lots, that the wait is an average counting only time a player spends in Crescent Coast, and that a single wait can be much shorter or longer
- **AND** the list SHALL link its place on the mechanics page, and the row SHALL link the market stalls on the map.

#### Scenario: A market-only item

- **WHEN** a player opens the Ferryman's Knot page
- **THEN** Sources holds a Milldenn Market row with a lot of one, a price of 7,200 to 18,000 gold, its chance per restock and its expected wait
- **AND** the row links the Milldenn Market page and the stalls on the map

#### Scenario: An item on two shelves

- **WHEN** an item is on both the plant shelf and the sundries shelf
- **THEN** Sources shows one row per shelf, each with that shelf's quantity, price and chance

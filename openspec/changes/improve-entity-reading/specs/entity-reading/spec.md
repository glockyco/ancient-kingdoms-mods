## ADDED Requirements

### Requirement: Readable item relationships
Item pages SHALL expose short acquisition relationships with their conditions, quantities and available destinations at phone and desktop widths.

#### Scenario: Compare Bellflower sources
- **WHEN** a player compares the vendor, harvest and market
- **THEN** each applicable price, chance, quantity and map action is readable without horizontal scrolling and market opening odds remain distinct from harvest odds

### Requirement: Item identity and vendor comparison
Item pages SHALL show an available game tooltip on first load. Vendor offers SHALL keep each merchant, location, price, requirements and applicable map destination together. Withheld currencies SHALL remain anonymous.

#### Scenario: Compare a token purchase
- **WHEN** a player finds Adventurer Quirin on Pack 10 Rune Ward Emblems
- **THEN** the offer shows The Molten Summit, the Frozen Rune quantity and an item link, and the narrow layout releases the pinned name background

#### Scenario: Inspect equipment
- **WHEN** a player opens Valaark’s Worldheart
- **THEN** the game tooltip is visible without interaction and the player can inspect additional stats and follow the monster drop back to Valaark

### Requirement: Consistent profession layout
Profession guides SHALL share vertical spacing rules and adapt numbered instructions to the available width.

#### Scenario: Read fishing instructions
- **WHEN** the guide moves between narrow and wide layouts
- **THEN** the steps retain their sequence, all tier timings remain readable and the calculator link reaches its heading

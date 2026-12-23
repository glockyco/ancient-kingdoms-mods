## ADDED Requirements

### Requirement: Decisions survive navigation
The site SHALL preserve relevant temporary work when returning to a player task and distinguish local inventory from shareable settings.

#### Scenario: Check an ingredient
- **WHEN** a player plans 19 Greater Potions at 0% with the safer budget and seven Rose Essences, visits the ingredient and returns
- **THEN** the plan still shows 59 tries and 111 more Rose Essences without putting owned counts in the URL

### Requirement: Evidence agrees across entry points
A reverse list SHALL include supported sources and the conditions that govern each offer.

#### Scenario: Faction access
- **WHEN** a player checks Bellflower and Elven Kingdom
- **THEN** the merchant threshold and available standing sources agree with NPC, monster and quest details

### Requirement: Guides connect to actions
Guides and search SHALL connect player goals to relevant destinations with compatible inputs, known restrictions and usable alternatives when an exact position is unavailable.

#### Scenario: Brew at current skill
- **WHEN** a player selects a Tier II Greater Potion of Healing from Alchemy at 30%
- **THEN** the planner opens at 100% success and distinguishes learning from supplies and station

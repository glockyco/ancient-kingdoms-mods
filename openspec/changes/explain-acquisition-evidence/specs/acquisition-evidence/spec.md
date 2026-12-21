## ADDED Requirements

### Requirement: Disputed quantities have evidence

The item and recipe SHALL preserve the game quotation where displayed, name the conflicting quantities and distinguish observed delivery from unresolved evidence.

#### Scenario: Conflicting pack text

- **WHEN** the tooltip says 25 and contents say 100 without a verified grant
- **THEN** the conflict is explicit and neither value is presented as an observed grant

#### Scenario: Only crafting has a measured grant

- **WHEN** a recipe grants 100 arrows and the quoted description says 25
- **THEN** the recipe and item distinguish the verified crafting result from unverified purchase delivery and a refused use of a directly granted pack

### Requirement: Attempt and reward labels identify the event

Gathering relations SHALL distinguish a successful attempt from a reward conditional on success and name the relevant tool and skill assumptions.

#### Scenario: Iron Ore

- **WHEN** a player compares the item to its mineral node at zero Mining with a Common pickaxe
- **THEN** the reader can distinguish 80% attempt success from 100% conditional yield in the audited build

#### Scenario: An attempt is unavailable

- **WHEN** a prerequisite blocks a gathering attempt
- **THEN** the result explains the unmet condition and equality of two zero rates cannot establish a guaranteed reward

#### Scenario: A probability is missing

- **WHEN** the projection has no result for the requested event and assumptions
- **THEN** the item, resource and map views preserve the unknown separately from a measured or computed zero

### Requirement: Coverage is safe and actionable

The public coverage index SHALL count only publishable gaps, explain scope and link to consistent contextual evidence without revealing excluded content.

#### Scenario: Indirect and withheld fixtures

- **WHEN** an indirect pack, a genuine unknown and a withheld record are processed
- **THEN** the genuine public gap has a working detail link, the pack retains its actual route and the withheld fixture leaves no public trace

#### Scenario: An item comment names a withheld ingredient

- **WHEN** an export contains a developer comment, even on a public item
- **THEN** the comment remains in the private export and is absent from the public SQLite file, search index and serialized page data
- **AND** preparation refuses to compress an older database that still exposes the field

## Purpose

Defines what the export guarantees about the values it writes: that they describe the game rather than the session that read it, so a second export of one game build produces the same data and a difference means the game changed.

## Requirements

### Requirement: An export of one game build is reproducible

Exporting twice from the same game build SHALL write the same values. A difference between two exports of one build is a defect in the export, not a change in the game.

#### Scenario: A second export of one build

- **WHEN** the game build, the configuration and the exported scope are unchanged
- **THEN** a second export writes the same values as the first
- **AND** the identifiers, the row order and the published asset files are unchanged

#### Scenario: The game changes

- **WHEN** a game build changes a value the export publishes
- **THEN** the export reports that difference

### Requirement: Placement identifiers describe authored world positions

Placement identifiers SHALL use `prefix_{x}_{y}`, with world coordinates rounded to nearest whole
units using `Math.Round(..., MidpointRounding.AwayFromZero)` and negative zero normalized to `0`.

#### Scenario: A midpoint position

- **WHEN** a placement stands at world position `(1.5, -1.5)`
- **THEN** its identifier ends in `_2_-2`

#### Scenario: A position rounds to zero

- **WHEN** a placement coordinate is negative and rounds to zero
- **THEN** that identifier component is `0`, not `-0`

### Requirement: Placement prefixes retain their descriptive forms
Existing descriptive prefixes SHALL remain unchanged, except altars SHALL use `altar_{name}_{zone}` and treasure locations SHALL use `treasure_{mapId}_{zone}`.

#### Scenario: Altar placement
- WHEN an altar placement is exported
- THEN its descriptive prefix is `altar_{name}_{zone}`

### Requirement: Placement identity uses authored start positions
Monster and NPC placement identifiers SHALL use the same `startPosition` as their exported position and zone. Runtime object numbers SHALL NOT determine placement identifiers.

#### Scenario: Runtime object numbers change

- **WHEN** a new session assigns different runtime object numbers without moving a placement
- **THEN** its identifier remains unchanged

### Requirement: Placement identifiers have no legacy aliases
The pipeline and website SHALL use these identifiers directly, without old-ID aliases or redirects.

#### Scenario: Reading an exported placement
- WHEN the pipeline or website refers to a placement
- THEN it uses the exported identifier directly without an old-ID alias or redirect

### Requirement: Duplicate placement identifiers fail the export
Duplicate placement identifiers within one export set SHALL fail the export rather than receive runtime-dependent tie-breakers.

#### Scenario: Duplicate authored identifier
- WHEN two placements in one export set receive the same identifier
- THEN the export fails without adding a runtime-dependent tie-breaker

### Requirement: A published value does not depend on the exporting session

A value the export writes SHALL be a function of the game's data. It SHALL NOT depend on the character that ran the export, on that character's progress, on the language the client had selected, on where an actor stood, on which way it faced, or on when during the session the export ran.

#### Scenario: A requirement the exporting character does not meet

- **WHEN** an item states a required level or a required class
- **THEN** the exported tooltip states the requirement
- **AND** it carries no emphasis that depends on the exporting character

#### Scenario: A different character exports

- **WHEN** two exports of one build are taken by characters of different level and class
- **THEN** they write the same values

### Requirement: Session-dependent renderings remove and declare contributions
Where the game offers a value only through a rendering that consults session state, the export SHALL remove that state's contribution rather than record it, and SHALL state in the exported data which contribution it removed.

#### Scenario: A travel item resolves the character's bind point

- **WHEN** a travel item renders the exporting character's bind-point zone
- **THEN** the exported tooltip states the generic bind-point destination
- **AND** it does not name that character's zone

#### Scenario: A fragment item reports the character's inventory

- **WHEN** a fragment item renders how many pieces the exporting character owns
- **THEN** the exported tooltip states `0 / X`, where `X` is the number required to combine the item
- **AND** it does not state that character's progress
- **AND** the baseline carries no completion colour

#### Scenario: An actor has moved

- **WHEN** an actor is not standing where the game placed it
- **THEN** the exported position is the position the game placed it at
- **AND** the row's zone is the zone of that same position

#### Scenario: An actor is not active

- **WHEN** an actor's object is inactive at the moment the export runs
- **THEN** the captured visual asset is the one its structure selects
- **AND** the recorded source names the structure the asset came from

#### Scenario: An actor's sprite is animated

- **WHEN** an actor's sprite is on any frame of its animation
- **THEN** the export captures the controller's initial frame
- **AND** a root-renderer branch prefers the canonical template over a live scene instance when that template exists
- **AND** a layered composite preserves the initialized scene instance

### Requirement: A value is read from a field no lifecycle method overwrites

Where the game holds one value in two fields, and one of them is assigned by a lifecycle method, the export SHALL read the field that method does not assign. Where only an overwritten field exists, the export SHALL fail rather than write whichever value the timing produced.

#### Scenario: Both fields are present

- **WHEN** an exported value exists in an authored field and in a field a lifecycle method assigns
- **THEN** the export reads the field the lifecycle method does not assign

#### Scenario: The reading is ambiguous

- **WHEN** the only field holding a value is one a lifecycle method overwrites
- **THEN** the export fails and names the field

### Requirement: Items carry the names players see

The export SHALL publish an item's English localized name, the one the game renders, rather than its raw name field. It SHALL name an armor set by its set augment's localized name, because a set piece's tooltip renders that name and the game never shows the augment's `nameArmorSet`. The export SHALL fail unless the game runs in English.

#### Scenario: Localization renames a set

- **WHEN** the export reads the Cryptcaller set augment, whose raw name is "Cryptcaller Armor Bonus Set" and whose English name is "Cryptcaller Regalia"
- **THEN** the item's name and its set name are "Cryptcaller Regalia"

#### Scenario: A set without a localized name

- **WHEN** the export reads the Cinderchant set augment, whose English name equals its raw name "Cinderchant Armor Bonus Set"
- **THEN** its set name is "Cinderchant Armor Bonus Set", as the set piece tooltip shows, not its unused `nameArmorSet` "Cinderchant Regalia"

### Requirement: The export declares the session state its values assume

The export SHALL record the session state that its values depend on, and the build SHALL fail when that state is not the state the published data assumes.

Rationale: a dependency that cannot be removed must at least be visible. The 0.9.31.0 patch made an item tooltip resolve through the client's selected locale, and nothing in the export or the build would have reported an export taken in Japanese. A recorded declaration turns a silent substitution into a failed build.

#### Scenario: The expected state

- **WHEN** the export is taken under the state the published data assumes
- **THEN** the export records that state
- **AND** the build proceeds

#### Scenario: An unexpected state

- **WHEN** the export is taken under a different locale than the published data assumes
- **THEN** the build fails and names the recorded state and the expected one

#### Scenario: A missing declaration

- **WHEN** an export carries no declared session state
- **THEN** the build fails rather than assuming the expected one

### Requirement: Runtime artwork comes from real game sprites

The export SHALL record a readable source image and its source identity for each selected visual asset. The manifest SHALL identify its entity, domain, artwork kind, source path, and source dimensions. A missing sprite SHALL NOT be replaced with a generic default item icon.

#### Scenario: An item has a direct icon

- **WHEN** an item has an assigned image sprite
- **THEN** its `item/icon` asset comes from that sprite
- **AND** the manifest names the direct sprite field

#### Scenario: An item resolves an icon by name

- **WHEN** an item lacks a direct sprite but its icon name resolves to a non-default collection icon
- **THEN** the export records that resolved icon and its collection source

#### Scenario: An item has no real icon

- **WHEN** an item has no direct sprite or non-default collection icon
- **THEN** the export creates no `item/icon` manifest row for it

### Requirement: Exported artwork identifies its game-backed family

The export SHALL support primary art for monsters, NPCs, non-mercenary pets, and chests. It SHALL support icons for items, skills, classes, gathering resources, and mercenary pets. An item with a summoned pet or a treasure-map image SHALL carry that asset under its separate `pet` or `treasure_map` kind.

#### Scenario: A mercenary has variable appearance

- **WHEN** the export encounters a mercenary
- **THEN** it exports its static party emblem as `pet/icon`
- **AND** it does not export an arbitrary assembled portrait as `pet/primary`

#### Scenario: A gathering resource has a journal icon

- **WHEN** a gathering resource has a journal icon
- **THEN** the export uses that icon as `gathering_resource/icon`
- **AND** it does not treat a font-glyph index as an image

#### Scenario: An item includes other artwork

- **WHEN** an item has a pet prefab or a treasure-map image
- **THEN** the export records the corresponding `item/pet` or `item/treasure_map` asset separately from its icon

### Requirement: Successful export sessions declare all required runtime outputs

An export SHALL register each required runtime output under one exporter ID and one relative path. A successful session SHALL declare each file's exporter ID, path, byte size, top-level record count, and SHA-256 digest. It SHALL record the game version, build provenance, and selected locale. Referenced runtime images SHALL be included in the session's integrity check. Curated input files SHALL NOT be registered as runtime outputs.

#### Scenario: A complete export runs

- **WHEN** all registered exporters succeed and all declared files pass integrity checks
- **THEN** a session manifest lists every required runtime file and its verified content
- **AND** no output path or exporter ID has more than one owner

#### Scenario: A declared file is missing or changed

- **WHEN** a required file is missing or its contents disagree with its manifest entry
- **THEN** the session is refused as incomplete

#### Scenario: A file remains from a removed exporter

- **WHEN** a prior directory still holds `doors.json` or `interactive_objects.json` after those exporters are removed
- **THEN** neither file appears in the current session's artifact collection
- **AND** the collector reports only paths owned by the current manifest

### Requirement: Export promotion is atomic for a complete session

An export SHALL write a fresh staging session. It SHALL expose a new immutable session only after every required exporter and integrity check succeeds. A failed run SHALL leave the previous promoted session unchanged.

#### Scenario: One exporter fails after other exporters wrote files

- **WHEN** a required exporter fails during a new run
- **THEN** the new run is not promoted
- **AND** the last promoted session remains byte-for-byte unchanged

#### Scenario: A successful session is promoted

- **WHEN** all required exporters and output checks succeed
- **THEN** downstream readers can select exactly that completed session
- **AND** no later export mutates any file inside it

### Requirement: Seasonal definitions do not depend on the active season

The export SHALL record each season's identity, its Double XP buff skill and its shop items from the game's configuration, and each monster's and NPC's season from its definition. These values SHALL NOT depend on whether a season is active while the export runs. A missing season configuration SHALL fail the export.

#### Scenario: Exporting during Halloween

- **WHEN** one build is exported during Halloween and again in July
- **THEN** both exports write the same seasons, buff skills, shop items and actor seasons

#### Scenario: A season's shop list is missing

- **WHEN** the game configuration has no shop list for a season
- **THEN** the export fails and names the missing season list

### Requirement: Virtue definitions do not depend on the exporting character

The export SHALL record each virtue's name, rank point thresholds, rank titles, Blessing skill and each rank's English effect text from the game's own tables, and the points the game holds as data. These values SHALL NOT depend on the exporting character's virtues or on the client language. A virtue without a Blessing skill or a text SHALL fail the export.

#### Scenario: The exporting character has a blessing

- **WHEN** one build is exported by a character with an active Humility blessing and again by one without a blessing
- **THEN** both exports write the same virtue data

#### Scenario: The client shows another language

- **WHEN** the client language is Spanish during the export
- **THEN** the exported titles and effect texts are the English ones

#### Scenario: A virtue lacks its Blessing skill

- **WHEN** no Blessing skill names one of the six virtues
- **THEN** the export fails and names that virtue

### Requirement: Shrines are exported as placements

The export SHALL record each shrine in the world with its virtue, zone and authored position, under a placement identifier with the prefix `shrine_{virtue}_{zone}`. Prefabs and other objects outside the world scene SHALL NOT be exported.

#### Scenario: Two shrines for each virtue

- **WHEN** the world holds two shrines of each virtue, each in a different zone
- **THEN** the export writes twelve shrine placements, each naming its virtue and zone under its own identifier

### Requirement: Chambers definitions come from game configuration

The export SHALL provide the Chambers keeper, seal and reward item identities, monster pool and named encounter groups with guard and optional support identities from game configuration. Required missing or inconsistent references SHALL fail export rather than produce an empty substitute.

#### Scenario: A configured encounter has no support

- **WHEN** an encounter group has guards and no support monster
- **THEN** the export preserves the guards and a nullable support reference
- **AND** it does not invent a support monster

#### Scenario: A required Chambers reference is missing

- **WHEN** the config, keeper, seal, reward, pool or a required group member cannot be resolved
- **THEN** export fails with the affected reference
- **AND** the previous promoted session remains unchanged

### Requirement: Chambers rule values use game calculations

Exported Chambers rules SHALL call the game's static calculations where callable, with deterministic declared input domains. They SHALL cover entry, timing, trial limits, enemy scaling, token rewards and experience. Exact stochastic distributions SHALL retain their rules rather than be inferred from samples. The exporting character and run SHALL NOT select the rule data.

#### Scenario: Exporting with another character

- **WHEN** two characters with different levels and veteran points export the same build
- **THEN** their Chambers definitions and rule tables are identical

#### Scenario: A callable scaling value changes

- **WHEN** the game's Health or Power calculation changes for an exported input
- **THEN** the export records the new calculated value without a handwritten replacement formula

#### Scenario: A requested input is outside the exported domain

- **WHEN** a downstream scaling request is not covered by the declared rule data
- **THEN** it fails explicitly instead of interpolating rounded values or silently clamping to a different input

### Requirement: The Chambers keeper has an explicit role

NPC role data SHALL carry `is_chambers_of_chaos_keeper` from the game's entry flag. The pipeline and website SHALL preserve it in role data, role filters, role bitmasks, search keywords, service descriptions and notable-NPC classification. They SHALL NOT infer it from the NPC's name or proximity.

#### Scenario: Exporting Mordrath

- **WHEN** Mordrath has the Chambers entry flag
- **THEN** its exported and published role identifies it as the Chambers keeper
- **AND** role searches and its description explain that service rather than treating it as a villager

### Requirement: Augment upgrade exports retain valid next-quality links

The export SHALL distinguish catalyst items as `item_type: "augment_upgrade"`. Augments SHALL carry `augment_next_quality_id` for the next augment only when the game permits the upgrade, otherwise null. The pipeline SHALL preserve the link and type, and website type lists SHALL provide a reviewed display label.

#### Scenario: A valid quality transition

- **WHEN** an augment's next-quality reference passes the game's upgrade eligibility check
- **THEN** the export identifies that exact next augment
- **AND** it does not infer a link from matching names

#### Scenario: Legendary or invalid transition

- **WHEN** the augment is already Legendary or its next-quality reference fails the game's check
- **THEN** `augment_next_quality_id` is null
- **AND** downstream consumers create no upgrade method for that input

### Requirement: Market goods come from the game's catalog

The export SHALL read the Milldenn Market's shelves, boss finds, dungeon finds and market-only items from the catalog the game builds from its own data. It SHALL preserve shelf order, weights and duplicate entries. A missing or empty shelf or an item reference absent from the item export SHALL fail the export.

#### Scenario: A boss drop leaves the sundries shelf

- **WHEN** a boss drop table holds an item from the game's sundries list
- **THEN** the exported sundries shelf omits that item, as the game's catalog does

#### Scenario: A market item is missing from the item export

- **WHEN** a catalog item has no exported item record
- **THEN** export fails with the item's name
- **AND** the previous promoted session remains unchanged

### Requirement: Market rule values use game data

The export SHALL take stall positions, the staffing range, trader levels, restock size and timing, the price multiplier range and the dungeon find price, lot quantities, the shelf that may only open a restock, and find constants from the game. A seeded parity probe SHALL compare the published draw model with the game's own draws and fail on a mismatch. The probe SHALL leave the game's random state and catalog as it found them.

#### Scenario: The game changes a shelf weight

- **WHEN** a new game build changes a shelf weight
- **THEN** the next export records the new weight without a handwritten replacement

#### Scenario: The draw model disagrees with the game

- **WHEN** a seeded game restock holds a different lot, item or quantity than the exported model predicts for that seed
- **THEN** export fails with the seed and both results

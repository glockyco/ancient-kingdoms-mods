## Purpose

Governs how configured redactions keep private or unreleased game content out of the published compendium. It defines which references a redaction follows, how far removal cascades, which publish surfaces it covers, and how the build proves that nothing survived.

## Requirements

### Requirement: Two independent zone redaction mechanisms

The pipeline SHALL provide two separately configured zone mechanisms, and a zone SHALL be subject only to the mechanisms that name it.

#### Scenario: Mechanisms are separately configured
- WHEN a zone is named by only one redaction mechanism
- THEN only that mechanism applies to it

### Requirement: Zone redaction mechanisms preserve their distinct effects
Position suppression SHALL preserve every entity and remove geometry for a released zone whose positions the developers asked the compendium not to publish. Unreleased-zone exclusion SHALL remove everything related to a zone that has not shipped.

#### Scenario: A released zone without a map

- **WHEN** a zone is configured for position suppression only
- **THEN** its monsters, items, quests, and other entities remain published
- **AND** no position, boundary, or other geometry for that zone is published

#### Scenario: An unreleased zone

- **WHEN** a zone is configured for unreleased-zone exclusion
- **THEN** the zone and everything related to it is absent from the published output

#### Scenario: Mechanisms stay independent

- **WHEN** one zone is configured for each mechanism
- **THEN** the released zone keeps its entities
- **AND** the unreleased zone's removal does not depend on the other zone's configuration

### Requirement: Zone redaction accepts configured identifier sets
Each mechanism SHALL accept an arbitrary set of zone identifiers from configuration. Neither mechanism SHALL hardcode a zone identifier.

#### Scenario: Adding a zone

- **WHEN** a zone identifier is added to either mechanism's configuration
- **THEN** that mechanism applies to it on the next build with no code change

### Requirement: Zone references are discovered from the schema

Both mechanisms SHALL determine the columns they act on by inspecting the database schema rather than from a maintained list of tables. Discovery SHALL cover direct zone references and sub-zone references, and SHALL resolve a sub-zone reference to its parent zone.

Discovery SHALL also cover zone identifiers embedded in JSON values, in both the numeric and the string zone-identifier spaces.

#### Scenario: A new entity type is added

- **WHEN** a table carrying a zone reference is added to the schema
- **AND** a row in it references a redacted zone
- **THEN** the applicable mechanism acts on that row without a change to the redaction code

#### Scenario: Sub-zone reference

- **WHEN** a row references a sub-zone belonging to a redacted zone
- **THEN** the row is treated as referencing that zone

#### Scenario: Zone identifier inside JSON

- **WHEN** a JSON value holds a zone identifier for a redacted zone, in either identifier space
- **THEN** the applicable mechanism acts on that value

### Requirement: Each reference has one declared meaning

Every reference the build acts on SHALL carry one declaration stating the direction in which it carries reachability and which geometry it governs. The direction SHALL be one of three: the row makes the entities it names reachable, the entities it names make the row reachable, or neither. Every pass SHALL read that one declaration rather than keeping its own list, so that no two passes can disagree about the same column.

#### Scenario: Declared reachability direction
- WHEN a reference is declared
- THEN it states whether the row makes the named entities reachable, the named entities make the row reachable, or neither
#### Scenario: A pass needs a reference's meaning

- **WHEN** any pass decides what to do with a reference
- **THEN** it uses the single declaration for that reference

### Requirement: Destination references do not confer reachability

A reference that a row uses to name a destination SHALL NOT make that destination reachable. Otherwise a boundary into redacted content makes the redacted content reachable through the boundary itself.

#### Scenario: Destination does not become a source
- WHEN a boundary names a redacted destination
- THEN the destination does not become reachable through the boundary
#### Scenario: A reference into redacted content

- **WHEN** a published row names a redacted zone as a destination
- **THEN** the redacted zone is not reachable through that row

### Requirement: Reference declarations follow data direction

A declaration SHALL state the direction the data means. A row that lists the members it is composed of does not provide them, because the members provide the row.

#### Scenario: A row composed of the rows it names

- **WHEN** a reference declares that the entities it names make the row reachable
- **THEN** removing all of those entities removes the row
- **AND** the row does not make those entities reachable

#### Scenario: An undeclared reference

- **WHEN** the data holds a reference form that no declaration covers
- **THEN** the entity it names is not removed on account of it
- **AND** the surviving reference to removed content fails the build

### Requirement: Position suppression removes geometry and keeps entities

For a zone under position suppression, the published output SHALL contain no map geometry or position fields belonging to that zone, including boundaries, destination coordinates, path geometry, and positions embedded in JSON values. Every entity of that zone SHALL remain published with its non-geometric data. By owner choice, rounded positions in published placement identifiers and URLs SHALL remain unchanged; these identifiers are not suppressed map geometry.

#### Scenario: Entities survive

- **WHEN** a zone is under position suppression
- **THEN** its monsters, spawn records, and other entities remain published without position fields
- **AND** their placement identifiers and URLs retain their rounded position components

#### Scenario: Geometry inside JSON

- **WHEN** a JSON value holds a position for a location in a suppressed zone
- **THEN** that position is not published

### Requirement: Unreleased-zone exclusion removes related rows

For a zone under unreleased-zone exclusion, the published output SHALL contain no row that references the zone, and no row for the zone itself.

Prose that merely names a zone is not a reference. Content SHALL NOT be removed because its name, tooltip, description, or lore text mentions a redacted zone.

#### Scenario: Row references the zone

- **WHEN** a row references an excluded zone through a column or an embedded identifier
- **THEN** the row is absent from the published output

#### Scenario: Prose mention only

- **WHEN** a quest, item, or monster names an excluded zone in text and holds no reference to it
- **THEN** it remains published unchanged

### Requirement: Removal follows references to any depth

An entity SHALL be removed when every source, spawn, or user that made it reachable has itself been removed, however many references separate it from the excluded content.

#### Scenario: Removal beyond the first step

- **WHEN** excluding a zone removes the only spawns of a monster
- **AND** that monster was the only source of an item
- **THEN** both the monster and the item are absent from the published output

#### Scenario: A surviving source keeps an entity

- **WHEN** an entity remains reachable from content outside the excluded zone
- **THEN** it stays published
- **AND** only the references to removed content are gone from it

### Requirement: Previously unconnected entities survive redaction
An entity that was reachable from nothing before the redaction SHALL NOT be removed by it. Unconnected content is not evidence of unreleased content, and the published compendium contains such content deliberately.

#### Scenario: Unreachable content is untouched

- **WHEN** an entity was reachable from no released content before the redaction
- **AND** it holds no reference to redacted content
- **THEN** the redaction neither removes it nor reports it

### Requirement: Reachability considers every reference kind

Deciding whether an entity is still reachable SHALL consider every kind of reference the data supports, including references embedded in JSON values, and SHALL NOT rely on one relationship alone.

#### Scenario: Reachable through a non-obvious relationship

- **WHEN** an entity's only remaining reference comes from a relationship other than the one that made it a candidate
- **THEN** the entity stays published

#### Scenario: A monster that is only ever summoned

- **WHEN** a monster has no spawn record and is summoned by content that remains published
- **THEN** the monster remains published

#### Scenario: A summoner in an excluded zone

- **WHEN** the only content that summons a monster is removed
- **AND** the monster has no spawn record and no other reference
- **THEN** the monster is absent from the published output

#### Scenario: No remaining reference of any kind

- **WHEN** no reference of any kind to an entity remains
- **AND** the entity became a candidate through excluded content
- **THEN** the entity is removed

### Requirement: An aggregate is removed with its members

An entity whose only reachability comes from the entities it aggregates SHALL be removed when none of those members survives, and SHALL be recorded as following them. It SHALL remain published while any member remains.

An armour set bonus is such an entity. A player reaches it by wearing its member pieces, so a set whose every piece is removed is unobtainable and describes content no player can see.

#### Scenario: Every member is removed

- **WHEN** every member of an aggregate entity is removed
- **AND** no other reference reaches the aggregate
- **THEN** the aggregate is absent from the published output
- **AND** the record for it names the members it followed

#### Scenario: A member survives

- **WHEN** at least one member of an aggregate entity remains published
- **THEN** the aggregate remains published

#### Scenario: An aggregate over released members

- **WHEN** an aggregate's members are all published content
- **THEN** the redaction neither removes it nor reports it

### Requirement: Removal covers every publish surface

Content removed by a redaction SHALL be absent from every published surface, not from the compendium database alone. This includes the search index, published image files, and prerendered pages including any data payload they embed.

#### Scenario: Image files

- **WHEN** an entity is removed
- **THEN** no image file for it is published

#### Scenario: Search index

- **WHEN** an entity is removed
- **THEN** no search entry names or returns it

#### Scenario: Prerendered pages

- **WHEN** a zone is excluded
- **THEN** no page is published for it
- **AND** no published page links to it or names it as a destination

### Requirement: Boundary references are scrubbed rather than left dangling

A published entity that references excluded content across the boundary SHALL remain published with that reference cleared. It SHALL NOT retain the destination's identifier, a name generated from the destination, or coordinates of the destination, and SHALL NOT hold a reference to a removed row.

The entity's own identifier is not a reference. An identifier that contains the name of a redacted zone SHALL NOT be rewritten, for the same reason that prose naming the zone stays.

#### Scenario: Portal into an excluded zone

- **WHEN** a portal in a published zone leads to an excluded zone
- **THEN** the portal remains published with its requirements
- **AND** its destination identity, destination name, and destination coordinates are absent

#### Scenario: Generated text naming the destination

- **WHEN** an entity's displayed name was generated from a removed destination
- **THEN** the published name does not disclose the removed destination

#### Scenario: The entity's own identifier contains the zone name

- **WHEN** a published entity has an identifier that contains the name of a redacted zone
- **THEN** the identifier is published unchanged
- **AND** the verification does not report it

### Requirement: Manually excluded identifiers

The configuration SHALL accept an explicit list of entity identifiers to exclude, and the build SHALL remove them together with their dependents.

Rationale: content that no player can reach can exist with no reference edge at all. `valaarks_corrupted_seal` has no source, no usage, and no zone reference, which makes it indistinguishable by reference from the unconnected items the compendium publishes on purpose. Such content can only be named.

#### Scenario: Identifier listed explicitly

- **WHEN** an entity identifier is listed for manual exclusion
- **THEN** the entity is absent from every publish surface

#### Scenario: Unconnected content is not removed automatically

- **WHEN** an entity has no source and no usage
- **AND** it is not named for manual exclusion and holds no reference to redacted content
- **THEN** it remains published

### Requirement: Configured removal has one implementation

Every configured way to remove an entity SHALL use the same removal machinery. A mechanism SHALL NOT delete published rows through a path of its own, because such a path follows only the references its author remembered, records no provenance, and is invisible to the verification.

#### Scenario: An entity is named for removal in configuration

- **WHEN** configuration names an entity of any kind for removal
- **THEN** the entity and its dependents are removed by following declared references
- **AND** the ledger records the entity, its mechanism, and its reason

#### Scenario: A configured removal is verified

- **WHEN** any configured mechanism removes an entity
- **THEN** the verification scans the published output for that entity's identifier

#### Scenario: One configuration key for one meaning

- **WHEN** two configuration keys would remove an entity by naming it
- **THEN** the specification keeps one of them

#### Scenario: The configuration is absent

- **WHEN** the redaction configuration cannot be read
- **THEN** the build fails
- **AND** it publishes nothing

### Requirement: Partial redactions report cleared data
A mechanism that keeps an entity and removes part of its data SHALL report what it cleared, so that the ledger covers it as well.

#### Scenario: A mechanism removes no entity

- **WHEN** a mechanism keeps its entities and removes part of their data
- **THEN** it reports what it cleared to the ledger
- **AND** it adds no identifier to the verification, because it removed none

### Requirement: Redaction decisions are recorded and reviewable

The build SHALL record every redaction decision in a version-controlled ledger. Each removed entity's record SHALL state the mechanism that removed it, the reason, and the already-removed entities the decision followed.

#### Scenario: An entity is removed

- **WHEN** redaction removes an entity
- **THEN** the ledger records its mechanism, its reason, and the removals it followed

### Requirement: Redaction ledger identities survive game builds
Each record SHALL be identified by something that survives a game build. For a positioned placement, the ledger SHALL use the descriptive identifier prefix followed by `@x,y`, with coordinates rounded using the ledger's existing rounding. The exported identifier's signed whole-unit `_{x}_{y}` suffix SHALL be removed before forming that key. Where a row has no position or is not a placement, the record SHALL keep its identifier.

#### Scenario: A placement is recorded

- **WHEN** a removed placement has a position and a published `prefix_{x}_{y}` identifier
- **THEN** the ledger identifies it as `prefix@x,y` using its existing coordinate rounding
- **AND** the record still names the entity the placement puts in the world

### Requirement: Ledger identity stays independent of placement identifiers
The ledger SHALL retain its existing identity and rounding independently of the published placement-ID format. The ledger and the published data may identify the same row differently.

#### Scenario: A patch renumbers placements

- **WHEN** a patch changes the runtime identifiers of removed placements without moving them
- **THEN** the ledger does not change

#### Scenario: A placement appears or moves

- **WHEN** a removed placement is added, moved beyond the recorded precision, or taken away
- **THEN** the ledger changes for that placement
- **AND** for any entry whose recorded chain names it, because the chain names the identity the placement is recorded under

### Requirement: Ledger verification detects changed decisions
A verification step SHALL compare the recorded decisions against those the current data produces and SHALL fail when they differ. Updating the ledger SHALL be a deliberate step, never a side effect of building.

#### Scenario: The excluded set changes

- **WHEN** a data or configuration change alters which entities are removed
- **AND** the ledger still records the previous set
- **THEN** the verification fails and reports what appeared and what disappeared

#### Scenario: Explaining one entity

- **WHEN** somebody asks why a specific entity is absent from the published output
- **THEN** the recorded chain answers it without reading the pipeline source

#### Scenario: Unchanged build

- **WHEN** the data and configuration are unchanged
- **THEN** rebuilding produces an identical ledger

### Requirement: The build fails when a redacted reference survives

After redaction and the cascade complete, the build SHALL verify that no published content references redacted content, and SHALL fail when it finds one. The verification SHALL cover values of any shape, including text and JSON, so that an undeclared reference form is still caught.

#### Scenario: Surviving reference

- **WHEN** a published value still holds an excluded zone or removed entity identifier
- **THEN** the build fails and reports where the reference was found

#### Scenario: Clean build

- **WHEN** no reference to redacted content remains
- **THEN** the verification passes and the build continues

#### Scenario: A new reference shape appears

- **WHEN** a schema change introduces a reference form the discovery step does not know
- **AND** a published value holds a redacted identifier in that form
- **THEN** the build fails rather than publishing it

### Requirement: Redaction verification scans current removals
The identifiers the verification scans for SHALL be the removals the current data produces, in the form the published data carries them. It SHALL NOT take them from the recorded ledger, because a ledger that has not been synced names the previous removals and the verification would report a clean result for content it never checked.

#### Scenario: The ledger has not been synced

- **WHEN** the data removes an entity that the recorded ledger does not name
- **AND** a published value holds that entity's identifier
- **THEN** the verification fails

### Requirement: Redaction does not weaken action requirements

Removing a referenced cost, component or condition SHALL NOT make a retained action free, unconditional or easier. Valid alternatives SHALL survive independently. A retained public entity with withheld eligibility information SHALL preserve a nonidentifying unknown condition rather than a dangling reference or an empty true requirement.

#### Scenario: Required component is removed

- **WHEN** a method requires several components together and one component is redacted
- **THEN** the remaining components do not become a complete cheaper method
- **AND** no removed component identity or generated name survives

#### Scenario: One alternative survives

- **WHEN** an action has independent alternatives and one is removed
- **THEN** a valid surviving alternative retains its original costs and conditions
- **AND** removal does not convert the whole condition into unrestricted access

#### Scenario: Public boundary retains a withheld requirement

- **WHEN** an otherwise public entity must remain under the boundary-reference rules but a required target is withheld
- **THEN** its eligibility remains explicitly unknown without disclosing the target
- **AND** the absent target is not interpreted as no requirement

### Requirement: Redaction preserves public probability meaning

A redacted acquisition projection SHALL preserve the probability semantics of retained public outcomes without exposing removed identities. It SHALL NOT silently renormalize weights, retry behavior or duplicate limits and continue claiming the old event's exact probability. An unprovable projection SHALL stop publication.

#### Scenario: Hidden pool member affects a public outcome

- **WHEN** a removed identity contributed weight or state to the same process as a retained outcome
- **THEN** a nonidentifying representation preserves the retained outcome's process semantics
- **AND** it does not publish a newly renormalized chance as though nothing changed

#### Scenario: Required semantics cannot be retained safely

- **WHEN** the build cannot preserve both the public probability meaning and the identity redaction
- **THEN** publication fails with the affected model's context
- **AND** no guessed probability or unredacted pool is published

### Requirement: Method visibility follows surviving roots and geometry policy

Acquisition normalization SHALL preserve the existing reachability and geometry policies across method, output, input and provider references. A cost reference or source-free cycle SHALL NOT create an acquisition root. Position suppression SHALL keep permitted non-geometric method facts without recreating locations through nested sources.

#### Scenario: Container cycle has no real source

- **WHEN** known definitions refer to each other but no surviving provider establishes an acquisition root
- **THEN** their contents may remain inspectable under the existing unconnected-content rule
- **AND** the cycle alone does not advertise an available source

#### Scenario: Method uses a suppressed provider

- **WHEN** a published method's provider lies in a position-suppressed zone
- **THEN** its permitted non-geometric facts survive
- **AND** direct or nested source inspection publishes no suppressed geometry

### Requirement: References to redacted content stay visible as placeholders

A published entry that refers to redacted content SHALL stay on its page as a placeholder instead of being left out. The placeholder SHALL keep the entry's own facts that do not identify the redacted content, such as an amount or a chance, and SHALL NOT name, link, picture or identify the redacted content.

#### Scenario: A quest gathers a redacted item

- **WHEN** a published quest's objective is an item the game flags `ignore_journal`
- **THEN** its Objectives show "Gather", the placeholder "Redacted item" and the amount
- **AND** its Game Tooltip shows "Redacted item (0/1)" where the game shows the item's name
- **AND** its search description says "Collect a redacted item."

#### Scenario: A monster drops a redacted item

- **WHEN** a monster's loot pool holds a drop whose item is redacted
- **THEN** its loot table lists the placeholder "Redacted item" with the drop's chance

#### Scenario: An item's recipe is redacted

- **WHEN** an item's crafting recipe is hidden by configuration
- **THEN** its page says it is crafted from a "Redacted recipe" and does not say it has no known source
- **AND** the page lists no materials of that recipe

#### Scenario: A material is used in a redacted recipe

- **WHEN** an item is a material or a mold of a recipe hidden by configuration
- **THEN** its Used in Recipes lists the placeholder "Redacted recipe"
- **AND** the row names neither the recipe's product nor the amount

#### Scenario: A portal needs a redacted key

- **WHEN** a published portal's key is redacted
- **THEN** the portal states that it needs a "Redacted item"

#### Scenario: Quest text names redacted content

- **WHEN** a quest's game text names a redacted item
- **THEN** the text stays as the game wrote it

#### Scenario: An NPC offers quests named for exclusion

- **WHEN** an NPC offers and completes two quests that the configuration names for exclusion
- **THEN** the NPC's Quests and Quests Completed Here each list the placeholder "2 redacted quests" and count both quests in the heading
- **AND** an item a quest needs lists the placeholder "Redacted quest" under Required for Quests, and a faction whose standing a quest requires lists it under Quests
- **AND** no placeholder states the quests' levels, needs or required standing
- **AND** no list, search result or page names the quests

### Requirement: A placeholder names the kind of redacted content

A placeholder SHALL read "Redacted" followed by the kind of content, such as "Redacted item" or "Redacted recipe". On a page it SHALL show a dashed empty slot where an icon would stand, and its dotted-underlined label SHALL open "Left out of the compendium at the developers' request." on hover, tap or key press, because phones and keyboards cannot reach a hover title. Text without room for the slot, such as a game tooltip or a search description, SHALL use the same words.

#### Scenario: A loot row and a tooltip line

- **WHEN** a redacted item appears in a loot table and in a game tooltip
- **THEN** the loot row shows the dashed slot and "Redacted item", and tapping or focusing the label and pressing Enter shows the reason
- **AND** the tooltip line reads "Redacted item"

### Requirement: A redacted drop keeps its chance and leaves the others known

A loot table SHALL state the chance of every drop, including a redacted one, by the same rules as published drops. A redacted drop SHALL take part in the calculation of the other drops with its retained probability, quest condition and equipment role, so it SHALL NOT make the other drops' chances unknown. A redacted quest drop's chance SHALL assume an unfinished gathering quest, as published quest drops do.

#### Scenario: A boss drops a redacted quest item

- **WHEN** Lord Vaelric's pool holds two redacted quest items at 10%
- **THEN** each redacted row shows 10.0%
- **AND** every other drop shows the chance it would have without the redaction, such as Hood of the Lich at 9.5% and 17.2% with a Fatecharm
- **AND** the item page of Hood of the Lich shows the same 9.5% for Lord Vaelric

### Requirement: Published recipe notes retain their game text

Monster-dropped recipe-note items SHALL remain published with their game text even when that text explains a recipe whose crafting method is redacted.

#### Scenario: A note describes a hidden recipe

- **WHEN** Steel of Ancient Dragons Notes, Valaark Ancient Coin Notes or Divine Essence Notes describe a recipe hidden by configuration
- **THEN** the note's item page keeps its text without publishing the hidden crafting method

### Requirement: Unencounterable escort prefabs stay hidden

The Compassion Escort NPC SHALL remain unpublished because its exported level and Health are prefab values rather than an NPC a player encounters.

#### Scenario: The export includes the escort prefab

- **WHEN** the Compassion Escort NPC appears in exported data
- **THEN** it receives no published NPC page with its prefab stats

### Requirement: Published zone names preserve the zone data

Zone names SHALL retain the spelling in the game's zone data when other in-game displays disagree. The build SHALL NOT override that spelling to resolve the disagreement.

#### Scenario: The minimap uses a different capital letter

- **WHEN** zone data names The Lone-lands and the minimap names The Lone-Lands
- **THEN** the compendium publishes The Lone-lands

### Requirement: Chambers challenge content is withheld until publication permission

Chambers riddle questions, choices and answers, and rune-puzzle titles, clues, words and solution order SHALL be withheld by default. Only content explicitly permitted by the recorded developer answer SHALL enter published outputs. Missing or invalid gate configuration SHALL fail closed. Generic trial objectives and penalties SHALL remain publishable without challenge content.

#### Scenario: The developer answer is pending

- **WHEN** the site is built before a publication answer is recorded
- **THEN** all riddle and rune-puzzle content is absent from the published database, HTML, payloads, search, browser database, scripts and artwork
- **AND** the page can still explain Riddle, Runes and Manuscript trial mechanics

#### Scenario: Only part of the content is permitted

- **WHEN** the recorded answer permits clue text but not solutions
- **THEN** only permitted fields can be published
- **AND** canonical rune order, answer indices and equivalent solution-revealing fields remain withheld

#### Scenario: Gate state is missing or malformed

- **WHEN** a build cannot resolve a valid challenge-publication configuration
- **THEN** publication fails rather than treating absence as permission

### Requirement: Spoiler controls do not authorize publication

A collapsed spoiler, hidden markup, unused module or client-side switch SHALL NOT bypass the challenge publication gate. Any permitted spoiler presentation SHALL be separately reviewed. Captures and image descriptions SHALL obey the same gate as structured challenge data.

#### Scenario: A hidden component embeds an answer

- **WHEN** a withheld answer occurs in a collapsed panel, page data or script bundle
- **THEN** publication verification fails even if no answer is visible on initial load

#### Scenario: A screenshot contains puzzle clues

- **WHEN** a selected capture includes withheld question text, rune labels, clue text or an answer sequence
- **THEN** that capture cannot be published while the applicable content remains withheld

### Requirement: Challenge withholding uses shared redaction accounting

Challenge content removals and field clearings SHALL pass through the shared redaction machinery and ledger. Gate verification SHALL scan the complete published surface set and SHALL NOT exempt newly added challenge tables or artwork.

#### Scenario: A new challenge field appears

- **WHEN** a game update adds a challenge field not explicitly covered by the permission policy
- **THEN** the field remains withheld
- **AND** its removal or clearing is accounted for rather than silently published

#### Scenario: Permission changes

- **WHEN** reviewed configuration changes which challenge content can be published
- **THEN** recomputed redaction decisions differ and require a deliberate ledger sync
- **AND** a stale ledger fails verification

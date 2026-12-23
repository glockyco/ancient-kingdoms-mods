# page-metadata Specification

## Purpose

Describe the metadata, structured data, and discovery output that the Ancient Kingdoms Compendium already publishes for its pages.

## Requirements

### Requirement: Pages publish their supplied title and description

Each prerendered page SHALL publish its route-supplied title and plain-text description in HTML. Detail descriptions SHALL use available entity data; a generator MAY return the same description for distinct entities.

#### Scenario: A visitor loads an item detail page

- **WHEN** the item page renders
- **THEN** its `<title>` and description meta tag contain the page-supplied title and generated item description

### Requirement: Pages publish canonical and social metadata

A page SHALL publish its absolute canonical URL without a trailing slash, except for the home page. The canonical URL SHALL also appear as its Open Graph URL. Its Open Graph and Twitter title and description SHALL match its HTML metadata. Open Graph type SHALL be `website`, locale SHALL be `en_US`, and Twitter card SHALL be `summary_large_image`.

#### Scenario: A page uses a path with a trailing slash

- **WHEN** metadata is generated for `/items/`
- **THEN** canonical and `og:url` use `https://ancient-kingdoms.compendiums.org/items`

#### Scenario: A page uses the home path

- **WHEN** metadata is generated for `/`
- **THEN** canonical and `og:url` end with `/`

#### Scenario: An unsuffixed fishing-family route selects its first variant

- **WHEN** a visitor opens `/gather-items/calm_fishing_spot`
- **THEN** its canonical and Open Graph URLs identify the selected suffixed placement, not the unsuffixed alias

### Requirement: Pages share a default social image

Each page SHALL use the absolute URL of `/og-default.png` for both Open Graph and Twitter images. Both image descriptions SHALL use the site logo/title-card alt text. Open Graph image dimensions SHALL be 1200 × 630.

#### Scenario: A crawler reads an item page

- **WHEN** the crawler reads Open Graph and Twitter metadata
- **THEN** both image tags point to the same default image and describe it as the site logo/title card

### Requirement: Robots rules identify crawlable and disallowed paths

`robots.txt` SHALL permit normal page crawling, disallow `/sitemap-manifest.json` and `/map?` query variants, and advertise `https://ancient-kingdoms.compendiums.org/sitemap.xml`. The canonical bare `/map` page SHALL remain crawlable.

#### Scenario: A crawler reads the robots policy

- **WHEN** the crawler asks for the sitemap and map crawl policy
- **THEN** it finds the sitemap URL, the map-query disallow rule, and no rule blocking bare `/map`

### Requirement: A sitemap manifest supplies the sitemap

The manifest SHALL include every prerendered, indexable, self-canonical page URL and the canonical home URL, except numbered list pages. The sitemap SHALL add every numbered list page with the date of its list's first page.

#### Scenario: Indexable page membership

- WHEN an indexable prerendered page has a self-canonical URL
- THEN the sitemap includes that URL

#### Scenario: A list has three pages

- WHEN the sitemap is built
- THEN it includes `/<list>/page/2` and `/<list>/page/3` with the date of `/<list>`
- AND it includes neither `/<list>/page/1` nor `/<list>/page/4`

### Requirement: Sitemap URLs are sorted
The generated sitemap SHALL list URLs in sorted order.

#### Scenario: Manifest order differs
- WHEN manifest entries arrive in a different order
- THEN sitemap URLs are still sorted

### Requirement: Semantic fingerprints govern sitemap dates
Equal semantic fingerprints SHALL preserve dates, changed or new fingerprints SHALL receive the generation day's UTC date, and removed URLs SHALL disappear.

#### Scenario: One page changes while another does not

- **WHEN** only one page's public cost changes
- **THEN** that page receives the generation date
- **AND** an unchanged page retains its earlier date

#### Scenario: Recipe teaching items change

- **WHEN** a recipe's displayed teaching-item membership, name, tooltip or icon changes
- **THEN** its semantic fingerprint changes and it receives the generation date
- **AND** the page and fingerprint consume the same teaching-item projection

#### Scenario: Storage layout changes

- **WHEN** normalized storage changes without changing a page's public facts
- **THEN** its semantic fingerprint and reconciled date remain unchanged

#### Scenario: Shared representation does not expand the hash workload

- **WHEN** equivalent page-facing values use shared immutable subtrees or independent copies
- **THEN** their fingerprints agree without expanding repeated subtrees into page-sized strings
- **AND** object insertion order does not affect the result
- **AND** changed scalar values, ordered array positions and duplicate multiplicity remain distinguishable

### Requirement: Sitemap lastmod requires a stored hash date
Hashed entries SHALL publish their stored `lastmod`, and bare entries SHALL omit it.

#### Scenario: A page cannot have a meaningful content hash

- **WHEN** a bare URL appears in the manifest
- **THEN** the sitemap lists it without `lastmod`

### Requirement: Sitemap aliases are omitted
The manifest SHALL omit fishing-family aliases whose canonical tag points to a placement.

#### Scenario: A fishing landing alias points to its first placement

- **WHEN** a family's unsuffixed page canonicalizes to a suffixed spot URL
- **THEN** the sitemap lists the placement and omits the alias

### Requirement: Production rejects obsolete sitemap schemes
Production SHALL use only manifest version 2 with `hash_scheme:"compendium-page-v2"`. Old or mixed schemes SHALL fail without replacing the prior manifest.

#### Scenario: The baseline scheme is obsolete

- **WHEN** production encounters a version-1 or mixed-scheme baseline
- **THEN** generation fails rather than resetting all dates or using an old reader
- **AND** the previous manifest bytes remain intact

### Requirement: Shared site identity uses JSON-LD

Every page SHALL include `WebSite`, `Organization`, and `Person` JSON-LD nodes with stable distinct identities. The website SHALL reference the organization as publisher; the organization SHALL reference the person as founder. The organization SHALL include its absolute logo URL. No shared `SearchAction` SHALL claim a public search endpoint that does not exist.

#### Scenario: A detail page renders the shared layout

- **WHEN** the HTML is prerendered
- **THEN** the three nodes link by `@id` and use absolute public URLs

### Requirement: Overview pages and breadcrumbs publish their visible structure

An overview that uses collection metadata SHALL emit a `CollectionPage` with an `ItemList` of its page entries on its first page, and its numbered pages SHALL NOT repeat it. Each list entry SHALL have its displayed name, canonical URL, and one-based position. A rendered breadcrumb SHALL emit a `BreadcrumbList` that follows its visible order; breadcrumb entries without links SHALL omit `item`. JSON-LD serialization SHALL prevent script-closing text from breaking out of its script element.

#### Scenario: An overview lists three entities

- **WHEN** its collection node renders
- **THEN** `numberOfItems` is three and positions follow the displayed entry order

#### Scenario: A numbered list page renders

- WHEN `/<list>/page/2` is prerendered
- THEN it emits no `CollectionPage`

#### Scenario: An entity name includes a closing script tag

- **WHEN** the name is serialized into JSON-LD
- **THEN** the text remains data and does not close the JSON-LD script

### Requirement: Lists that render one page have numbered pages

A top-level list whose HTML shows only its first page SHALL prerender every later page of its default order at `/<list>/page/<number>`, from 2 to its last page, with that page's rows in the HTML in the order the list shows them. Its first page SHALL stay at `/<list>`. The page count SHALL follow the list's current data and default page size.

#### Scenario: A list grows past a page boundary

- WHEN the list's rows grow past its last page
- THEN the next build prerenders the new page without a code change

#### Scenario: A crawler reads page 2 without JavaScript

- WHEN `/items/page/2` is fetched
- THEN its table links to the items the full list shows on page 2, in that order

#### Scenario: A page outside the range is requested

- WHEN `/items/page/1` or a page after the last is requested
- THEN no page is served under that URL

### Requirement: Page controls link the default view's pages

In a numbered list's default view, with no search, no active filter and its initial sort and page size, the page number, previous and next controls SHALL be links to the list's pages without a trailing slash and SHALL look as the buttons did. A plain click SHALL change the page in place and show the page's path in the address bar. With search, an active filter or another sort, the controls SHALL be buttons that keep the page in the list's query parameters on the list's first path.

#### Scenario: A visitor clicks page 2 on the first page

- WHEN the visitor clicks page 2
- THEN the table shows page 2 without loading a new document
- AND the address bar shows `/<list>/page/2`

#### Scenario: A visitor filters a numbered page

- WHEN the visitor applies a filter on `/items/page/2`
- THEN the address bar shows `/items` with the filter in its query
- AND the page controls are buttons

### Requirement: Numbered pages name themselves as canonical

Each numbered list page SHALL use its own URL as its canonical and Open Graph URL and SHALL keep the title and description of its list's first page.

#### Scenario: A crawler reads page 2 metadata

- WHEN a crawler reads `/items/page/2`
- THEN its canonical URL is `https://ancient-kingdoms.compendiums.org/items/page/2`
- AND its title is the item list's title

### Requirement: Every indexable page title is unique and truthful

Every prerendered, indexable page SHALL have a title distinct from all other prerendered, indexable pages. A detail title SHALL state the entity name or page subject, a truthful distinguishing context, and the ` - Ancient Kingdoms` brand suffix. It SHALL not turn an internal asset category into a more specific game claim. A missing or ambiguous field SHALL not be presented as known.

#### Scenario: A name belongs to an item and a skill

- **WHEN** both the Winter Orange food item and the Winter Orange skill are indexed
- **THEN** their titles distinguish the food item from the skill without claiming the skill has a player class

#### Scenario: A raw equipment category is broad

- **WHEN** a weapon has `WeaponDagger` as its internal category but is a spear
- **THEN** the title describes a light one-handed weapon, not a dagger

### Requirement: Detail titles distinguish every family and repeated placement

Titles SHALL use verified family labels and relevant, available context for items, skills, monsters, NPCs, quests, zones, summons, mercenaries, altars, gathering resources, factions, classes, chests, recipes, and professions. Identical names within a family SHALL receive additional truthful context. Each canonical placement page SHALL identify its specific placement. An alias that canonicalizes to the first placement SHALL not need a separate title.

#### Scenario: Several chests share one zone

- **WHEN** fifteen chests occur in Everfrost
- **THEN** all fifteen titles identify distinct chests without asserting unsupported chest tiers or names

#### Scenario: A fishing family has several canonical spot routes

- **WHEN** the canonical pages for individual Calm Fishing Spot placements render
- **THEN** each distinct placement has a distinct title

#### Scenario: A quest and a zone share a name

- **WHEN** Despair is both a quest and a zone
- **THEN** the two titles identify which page concerns the quest and which concerns the zone

### Requirement: Titles limit avoidable length without hiding identity

The title SHALL put the useful entity name first where possible and prefer a concise descriptor. It SHOULD remain at most 60 characters and SHALL not exceed 70 when a shorter truthful unique form exists.

#### Scenario: Concise truthful title
- WHEN a shorter truthful unique title fits within 70 characters
- THEN the title does not exceed 70 characters and prefers the useful entity name first

### Requirement: Unresolved title collisions use stable identities
When verified context cannot remove a collision, the title SHALL use a stable, canonical entity identity as a last resort.

#### Scenario: Context does not distinguish two placements

- **WHEN** two placements share a name, zone, and usable descriptive fields
- **THEN** a stable placement identifier makes their titles different

### Requirement: Title budgets preserve required identity
A title SHALL NOT truncate an entity name, invent a numeric level, or omit the brand merely to meet the budget. A title may exceed 70 characters if all shorter truthful, unique forms would lose required identity.

#### Scenario: An entity name is unusually long

- **WHEN** its full name and the shortest truthful unique context exceed 70 characters with the brand
- **THEN** the full name and identity remain present rather than being cut to an arbitrary length

### Requirement: The title collision gate checks rendered output

The prerender verification SHALL compare the decoded HTML `<title>` of every self-canonical, indexable page against every other self-canonical, indexable page. It SHALL fail on an empty title, a duplicate title, a missing brand suffix, or avoidably long titles. Noncanonical fishing aliases SHALL not count as separate indexed pages. The verification SHALL report colliding canonical paths so missing families cannot hide behind passing generator-unit tests.

#### Scenario: Two distinct URLs render the same title

- **WHEN** the prerendered pages contain duplicate titles
- **THEN** the verification fails and reports both page URLs

### Requirement: Numbered catalogs have distinct titles

Each indexable catalog page after the first SHALL identify its page number in the browser and social titles while retaining the canonical URL of that page.

#### Scenario: An item index has several pages

- **WHEN** a reader opens the first, second and final Items pages
- **THEN** the titles distinguish the three pages and each names the same catalog and brand

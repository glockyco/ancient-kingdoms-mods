## 1. Establish contracts

- [x] 1.1 Capture fixed-database forgotten and avatar overview and detail data, URLs, order, nulls, final-wave cases, repeated boss behavior and reward descriptions. Add synthetic edge fixtures where absent.
- [x] 1.2 Test normal detail reachability, search and sitemap declarations, map-only and achievement anchors. Add negative import tests for native SQLite, server initialization and .server.ts in browser graphs.

## 2. Migrate consumers

- [x] 2.1 Move altar domain reads, decoding and projections to the injected executor. Compare native and browser results against the same reviewed data. Keep canonical acquisition and test failure cleanup and 404s.
- [x] 2.2 Make the route adapters thin. Compare complete page payloads, prerender entries, URLs and links. Delete superseded local reads after parity.
- [x] 2.3 Render a paired item and monster drop through shared relations. Test conditional columns, full linked SSR output, popup agreement, no-JavaScript and existing phone layout.

## 3. Accept the slice

- [x] 3.1 Exercise overview and both detail families in a built preview at 390 and 1440 pixels in both themes. Verify boss and reward facts, links and navigation.
- [x] 3.2 Record remaining D7 domains and their next consumers in the parent plan. Do not close the parent on this slice alone.

### Before migrating the queries

The fixed database has two avatar and five forgotten altars. The page tests capture all seven ordered results, wave counts, boss identities, tier probabilities, absent subzones and descriptions. Both avatars have no tier rewards. Each forgotten description reports 75% per eligible final-wave kill and the level plus veteran scaling rule. A separate in-memory database exercises repeated final monsters, an enemy flagged only as fabled and an empty wave list. The overview keeps duplicate boss or elite occurrences. Detail deduplicates by ID, uses the first matching level and includes fabled enemies. Preserve those distinctions unless reviewed separately.

Entity tests check actual detail page modules, the static profession exception, map-only query encoding, achievement fragments and altar discovery. The browser query test builds the popup dependency graph with Vite and rejects native SQLite, server helpers and server-only modules. The migrated graph also includes the altar projection.

### Cutover and verification on 21 December 2026

Compared the complete serialized overview, prerender entries and seven detail payloads before and after the migration. All 136,545 bytes matched. This includes descriptions, achievements, art paths, activation tooltips, wave membership and drop probabilities. The native connection remains host-owned and shared. The sql.js test frees statements and closes its database even on failure. It checks a failed model load followed by successful reads, missing IDs and equality of every projected altar against native SQLite.

The built preview passed overview navigation, boss links and Back for Altar of War and the Crescent Coast Forgotten Altar at 390×844 and 1440×900 in dark and light Chromium. Verified the four linked rewards and 75% chance on the forgotten page and absence of the tier section on the avatar page.

Both drop directions now use RelationTable and a shared per-kill accessor. Valaark's Worldheart agrees across item, monster and popup reads. The phone preview followed both links with and without scripts and verified 6.3% and the boosted 14.8% on the monster. Major Potion of Rage exposes all 16 linked placements in static HTML, including repeated monsters in different zones. The interactive table pages ten and six. Tests cover zero, unknown, note, bestiary and Fatecharm columns. The build checked 4,434 canonical pages and ten paginated lists. Type checks, lint and all 1,751 website tests passed.

Remaining domains are tracked in the [delivery plan](../../plan-compendium-delivery/design.md#remaining-shared-reads). This completes the paired example only.

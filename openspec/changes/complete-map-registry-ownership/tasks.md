## 1. Physical selection identity

- [x] 1.1 Make marker-owned selection strategies and index metadata the sole physical selection identity in `marker-registry.ts`, `selection.ts`, and `resolve-selection.ts`. Verify monster spawn versus entity IDs, fishing groups, and unpositioned selection with focused `selection.test.ts` cases.
- [x] 1.2 Replace physical ID/type branching in `routes/map/+page.svelte` with the shared resolver. Verify click, map search, URL restore, browser history, and hover reach the same popup and highlights.
- [x] 1.3 Keep item and quest database-backed overrides distinct from physical selection. Verify a source item highlights only its exact fishing variant and an altar-only monster highlights its altars in `selection.test.ts`.

## 2. Popup ownership

- [x] 2.1 Extract family-specific `EntityPopup.svelte` bodies and their lazy detail loads without losing portal, NPC, monster, trap, or other family information. Verify every family against the existing desktop popup and preserve the current wording corrections.
- [x] 2.2 Replace the duplicate desktop and drawer `{#if}` dispatches in `routes/map/+page.svelte` with one owner-based popup host. Verify equivalent close, focus, select, and hover actions on both surfaces.

## 3. Decoration production

- [x] 3.1 For every `selection` and `decorations` field in `marker-registry.ts:97-120`, connect a real production consumer or delete the field. Compare the declarations against the produced layer IDs and verify no declaration remains inert in a focused marker registration test.
- [x] 3.2 Move patrol routes, wander ranges, relation arcs, altar radii, trap areas and destinations, portal destination arcs, and NPC teleport arcs from independent `layers.ts` branches to their source marker owners. Preserve precomputed selection arrays and verify each selected/visible layer's observable output.
- [x] 3.3 Preserve semantic draw order, physical portal identity, and stable URL visibility keys. Verify the `golden.test.ts` full layer list includes every registered point layer and expected decoration after reviewing intentional ID changes.

## 4. Remove zone focus and duplicates

- [x] 4.1 Remove `ZoneFocusSelect.svelte` and its sidebar/page focus state only after preserving recent accessibility work. Verify the sidebar still supports zone visibility and selected-zone navigation.
- [x] 4.2 Remove the `zone` focus parser/writer, `zone-filter.ts` wrapper, and zone dimensions of GPU filters in `url-state.ts`, `layers.ts`, and page state. Verify old `zone` links load without filtering, while `szone`, monster level, and NPC role behavior remains intact.
- [x] 4.3 Remove duplicated entity-type unions and obsolete selection, popup, layer, and visibility switches in `MapLink.svelte`, `+page.svelte`, and consumers. Verify existing `entity`/`etype` links and marker `layers` keys still round-trip.

## 5. Integrated map review

- [x] 5.1 Exercise map search, selection, popups, visibility, and browser back/forward at 1440×900 and 390×844 in a real browser. Verify corrected tooltip and popup copy survives the family split.
- [x] 5.2 Run focused map selection and registry tests, then `pnpm check`, `pnpm lint`, and the website build. Verify no obsolete wrappers remain and update changed map documentation and tests without pinning internal wording.

- [x] 5.3 Re-run selection lifetime, failure, compact arrival and keyboard regressions after each popup family moves. Inventory shared zone links before retiring focus. Preserve entity, etype, layers and szone and verify the planned inert zone behavior separately.

## Selection and popup host review on 21 December 2026

The marker definitions use shared strategies from `physical-selection.ts`. Template clicks group spawns. Explicit placement links retain their requested ID, including during history navigation. Positioned NPCs take priority over unpositioned definitions. The same resolver handles hover previews, including altar-only monsters. Virtual overrides retain exact source eligibility.

All 47 focused map tests passed. The local production build validated 4,434 canonical titles and ten lists. All 74 Chromium checks passed. At 390×844 and 1440×900 the placement test follows a zone link, uses Back and Forward, searches for Urzak, reloads the template link and closes a coordinate-free NPC popup without a focus action. Other checks cover keyboard marker activation, focus, delayed results, failed loads and compact drawer geometry.

The shared host supplies actions to both surfaces. At this stage family-specific presentation and loading still lived in EntityPopup. Before each extraction, compare the family's current facts, links and loading behavior on both surfaces. Repeat the integrated review after decorations and zone focus change.

### Portal and trap extraction

PortalDetails and TrapDetails now own the family-specific rendering. Neither family has a lazy database load. The trap heading uses the same display-name function as the registry. EntityPopup still owns the common shell, routing callbacks and families with deferred data.

At 390×844 and 1440×900, captured Molten Scald, the closed Crypt of Decay portal, Old Valorath and Trolls Cave before and after the extraction on local production builds. All eight panel images matched byte for byte. Text and ordered link destinations matched too. The Trolls Cave kill requirement opened Grushk's exact spawn, the key opened Hidden Passage Key and the destination opened the zone. Back restored the original portal for each on both surfaces.

At this stage task 2.1 remained open. Next compare the family-specific bodies with deferred data, including retry and a selection change before the request resolves. Keep shared load state only where the host actually needs it.

### Chest and gathering extraction

ChestDetails and GatheringDetails own their queries, item IDs and presentation. DeferredDetails handles the paint delay, retry, icon availability and cancellation on selection changes. Chest and monster drops share LootRow. EntityPopup still supplies the zone link and navigation callbacks.

Compared the text and ordered links of three chests, Ancient Fishing Spot, Iron Ore, Urzak, Hrimsorr and Fabled Zulkaz before and after extraction on local Chromium at 1440×900 dark and 390×844 dark and light. All 24 matched. The comparison baseline includes the restored rarity colors. The desktop captures matched byte for byte. Checked the phone drawers separately because animation timing can affect the capture.

With the database request blocked, the keyed chest and fishing spot retained their static information. Verified repeated failure offline, keyboard retry after reconnect, drawer expansion, collapse and focus. Releasing a pending chest request after opening Rusty Chest Key left the key selected without stale drops. The preview suite now includes the two outage journeys.

At this stage task 2.1 remained open for other families including NPCs, altars and monsters. Verify their extra state such as portraits, linked altar rewards and spawn details before moving it.

### Remaining physical popup families

NPCs and altars use the shared deferred loader. Monsters keep a staged load so a completed portrait and stats survive a later altar failure. Both paths use the same reward and boss item ID collection. Treasure owns its optional icon requests. Houses, market stalls and shrines render their static facts without a deferred query. Crafting stations only need the shared heading and zone.

Checked Rurik Ironbeard, Altar of War, Avatar of War, Urzak, Hrimsorr, Broken Map, Nightfall Refuge, Shrine of Compassion, Milldenn Market Stall, Cooking Oven, Trolls Cave and Molten Scald at 1440×900 and 390×844 in Chromium. Desktop captures and ordered destinations matched the previous versions. Verified the altar-only zone fallback, NPC roles and sale inventory, linked bosses and compact to expanded portraits. Repeated database failure, keyboard recovery, expansion and focus for the merchant, altar and world boss. NPC and altar cases now run in the preview suite.

### Decoration production

Replaced unused per-row descriptions with registered layer families. The renderer batches shared movement and relation data once, keeps areas below quest geometry and places destination dots immediately before NPCs. Portal requirements stay in the popup. There was no requirements radius in the rendered map.

All 59 focused map tests passed. Registry coverage verifies the owners, and the layer tests check paint order, selected portal width by physical ID, patrol and relation array reuse, wandering suppression and independent travel visibility. No deployed layer ID changed.

### Zone and link cutover

Removed the focus selector, state, wrapper and GPU zone predicates. Checked a legacy zone link with Teleri Elder and a separate link pairing an obsolete zone with a selected zone. The popup survived, toggling Zones updated visibility and the next URL omitted the obsolete parameter. Entity links, aliases and layer keys have round-trip coverage. NPC rendering and the keyboard list share the registry role mask. The production preview exposed an undefined extensions override on unfiltered layers. Layer construction now leaves absent options to deck.gl and the preview catches renderer errors.

### Integrated review

The production build passed 81 Chromium preview checks including direct input, identity, camera controls, search, history, compact arrivals, keyboard access, delayed loads and retry. The phone and desktop cases use 390×844 and 1440×900. The website passed type checking, lint and all 1,748 tests at this cutover.

Additional touch emulation covered 320×568, 390×844 and 844×390. At 390×844 in WebKit an off-center Teleri Elder tap kept the marker in place through expansion, collapse and dismissal. Focus deliberately moved the camera. The title toggles the drawer and zoom remains available above it. This preserves orientation even when a low marker ends up behind the sheet. No physical phone was used.

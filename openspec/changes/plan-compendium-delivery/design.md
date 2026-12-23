# Ancient Kingdoms Compendium implementation plan

**Baseline** · 20 December 2026 · Game 0.10.7.4 · Source d5964372 · GitHub c7dcbb11 differs by dependency and lockfile updates. The local website suite passed 1,600 tests. The browser findings are reproduced examples, not estimates of traffic or failure rates. Refresh measurements against the candidate.

Prioritize loss of function or misleading results, then repeated reading and navigation costs, then broader changes that benefit future features. P0 is the first patch. P1 is the next quality release. P2 and P3 are independent delivery tracks, not prerequisites for a patch. Each row links to the implementation checklist. Recheck paths and dependencies at the start of each slice. Keep release evidence separate from task status.

## Current guide cycle

P1.1 through P3.1 have [local verification](guide-verification.md). P3.2 and P3.3 remain open. Next establish the shared character contract, recoverable store and verified planner. The [first ID and size measurements](../plan-shared-game-model/measurements.md) inform that decision.

Use this order for player-facing work. Earlier release numbers below are historical. Keep correctness and accessibility repairs ahead of new features. Each row owns an independently testable decision. Verify dark desktop first, then narrow and wide layouts, light mode, keyboard, touch, static output and linked destinations. Keep deployment acceptance separate.

| Priority | Decision | Acceptance |
| --- | --- | --- |
| P1.1 | Find a fish | Compare all matching spots per timed cast using skill, rod and costume. Include lower-tier catches, unavailable spots and exact mapped placements. |
| P1.2 | Find a gem | Show the ore access threshold and chance per attempt alongside the gem chance per successful extraction for the chosen pickaxe. |
| P1.3 | Gather a quantity | Show harvest bounds for a target quantity with variable yields, eligibility and failed attempts. Compare vendor options. |
| P1.4 | Reuse gathering inputs | Offer an optional local setup with visible assumptions, reset and recovery when storage or gear is unavailable. Keep baseline references usable. |
| P1.5 | Plan recipe quantities | Scale ingredients for a target quantity after owned materials and batch yields. Preserve unlocks, failure costs and uncertain outputs. |
| P2.1 | Explore a region | Pilot Twilight Forest and compare a dungeon. Surface relevant levels, encounters, gathering, quests, services and connections above complete directories. |
| P2.2 | Prepare for a boss | Make spawn requirements, defenses, abilities, mechanics and loot directly reachable. Keep Lord Vaelric’s goblets separate from skills. |
| P2.3 | Prepare for a quest chain | Identify start, objectives, hand-in, rewards and unlocks. Sum only verified consumed items and distinguish checks and alternatives. |
| P2.4 | Compare many sources | Narrow Sapphire sources by relevant conditions. Preserve complete lists and restrict repeated-kill estimates to independent eligible kills with stable odds. |
| P3.1 | Compare class progression | Pilot Rogue skill unlocks and rank deltas using verified prerequisites and equipment restrictions. |
| P3.2 | Compare equipment | Use the reversible gear trial after planner and character prerequisites. Show stat deltas without universal scores. |
| P3.3 | Evaluate combat | Verify Shadowstrike against a specific target with shared rank, equipment and defense inputs. Withhold unsupported totals. |

## P0 · Restore reliable lookup

| Order | Change and scope | Ready when | Exit evidence |
| --- | --- | --- | --- |
| 0 | [Release rehearsal](../archive/2026-12-23-verify-release-candidate/tasks.md) section 1 and baseline journeys | Start now alongside failure reproduction | Record current successes and failures locally. CI orchestration tests require no game files. |
| 1 | [Failed data loads](../archive/2026-12-23-recover-browser-data-loads/tasks.md) | Start now | Interrupt database and item-list fetches. Retain fallback content and retry without reload. No stale busy state or missing-loot ambiguity. |
| 2 | [Mobile destination](../archive/2026-12-23-keep-map-targets-visible/tasks.md) | Independent of loader repair. Integrate both before final camera tests. | Boss, multi-node and quest links remain useful after asynchronous content settles on three phone widths. Preserve explicit camera, Back and keyboard access. |
| 3 | [Candidate check](../archive/2026-12-23-verify-release-candidate/tasks.md) section 2 | Rehearse fixes 1 and 2 together | Preview and uploaded output share identity. No upload on injected failure. Keep later checks incremental. |

Ship a proven repair independently if gate automation is still under construction. Run the same applicable checks manually and record exact inputs and results. Once the production gate lands, an unavailable or failed check blocks upload. Never publish from this plan alone.

## P1 · Readability, responsiveness and evidence

| Order | Owner | Sequencing and release test |
| --- | --- | --- |
| 4 | [Design system](../archive/2026-12-23-consolidate-website-design-system/tasks.md) | Keep dark first. Reuse the route matrix and permanent preview checks for focus, overflow, disclosures, static rows and popup recovery. Repeat the affected cases after the table layout change. |
| 5 | [Selection lifetime](../archive/2026-12-23-reuse-map-selection-data/tasks.md) | Retain the single-model and late navigation tests. Warm Back traces show less work. Repeat full reloads without competing builds before making any cold-load claim, especially for Pack 100 Arrows. |
| 6 | [Table navigation](../archive/2026-12-23-improve-reference-table-navigation/tasks.md) | Verify the stacked quality and pinned name beside level or a chosen stat with and without enhancement. Preserve shared links, stale preference recovery and the static page links. Then pilot Inventory returns. |
| 7 | [Acquisition evidence](../explain-acquisition-evidence/tasks.md) and [known bugs](../archive/2026-12-23-add-known-bugs-page/tasks.md) | Attempt and conditional odds, source coverage, ten reports and the repeated bag test shipped in P1. Keep purchase evidence open until a matching natural merchant offers the pack. Preserve uncertainty in the meantime. |
| 8 | [Profession links](../archive/2026-12-23-link-entities-to-profession-pages/tasks.md) and [list map links](../archive/2026-12-23-add-map-links-to-list-pages/tasks.md) | Verified all recipe outputs and 49 overview pages. Keep the desktop width and mobile return journeys in preview. |
| 9 | [Zoom controls](../archive/2026-12-23-add-map-zoom-controls/tasks.md) and [error pages](../archive/2026-12-23-add-site-error-page/tasks.md) | Camera, drawer and local HTTP checks passed. Verify the custom-domain response after an authorized deployment. |
| 10 | [Unique titles](../archive/2026-12-23-distinguish-detail-page-titles/tasks.md) | The Worker build checks home and static titles against the sitemap. Recheck class and caster context when English names change. |

P1 shipped on 21 December 2026. See the [release record](tasks.md) for production checks. Keep the Wandering Merchant purchase unverified until a natural offer permits a separate transaction test. Preserve the observed build separately from the review date on future game updates.

## Current handoff · 23 December 2026

Game 0.10.8.0, Steam build 27581459. Release #180 and the archived #178 work are in main. Historical measurements above describe their respective builds. Acquisition still owns the unobserved merchant transaction. Keep that evidence separate from P2.

The profession guides are implemented locally. The following usability queue takes precedence over unstarted expansion work. Keep historical release evidence above intact. Desktop is the primary audience. Test laptop and wide dark layouts first and retain touch, keyboard, light theme and static access.

| Priority | Next outcome | Acceptance example |
| --- | --- | --- |
| P1.1 | [Responsive item details](../archive/2026-12-23-improve-entity-reading/tasks.md) and shared relationship rows | Find and map Bellflower without sideways scrolling. Preserve dense comparisons and source evidence. |
| P1.2 | [Profession spacing and width](../archive/2026-12-23-improve-entity-reading/tasks.md) | Fishing timing and Herbalism steps use the available width with consistent section gaps across all guides. |
| P1.3 | Zone overview and navigation | Reach Twilight Forest resources directly. Show complete names, zone preview, connections and sortable encounter lists. |
| P1.4 | Monster encounters | Jump to Valaark mechanics, loot or spawns from the summary. Identify stats without hover. |
| P2 | Shared headers and navigation, then mechanics, classes and mercenaries, NPCs, quests, skills and recipes, then home | Apply proven patterns per domain. Lead Experience with an interactive answer and disclose formulas. Resolve mobile wordmark truncation and repeated version text. |
| P3 | Additional artwork, social previews and discovery metadata | Retain existing owners. Revisit character and gear pilots after entity journeys are usable. |

Continue technical work in the table below alongside the relevant domain. Before pruning, compare cold and warm lookup times and transfer sizes on the same device, browser, export and routes. Review shared reads in the order below with each domain. P3 research can proceed independently, but character and route features still require the evidence in their own plans.

## P2 · Consolidate without changing answers

| Owner | Dependency and decision |
| --- | --- |
| [Map registry](../archive/2026-12-23-complete-map-registry-ownership/tasks.md) | Shipped in #178. Direct picks preserve the camera. Keep legacy zone links inert and selected-zone navigation active. Repeat the integrated journeys before release. |
| [Altar and relation reads](../archive/2026-12-23-share-altar-and-relation-reads/tasks.md) | Shipped in #178. Keep the two-engine fixtures and paired drop preview checks as subsequent domains migrate. |
| [Professions](../archive/2026-12-23-complete-profession-page-system/tasks.md) | Use the existing four-page gate before the remaining nine. Reuse 4 and 8. Keep exact yields and static inventories. |
| [Storage audit](../prune-unread-database-data/tasks.md) | Measure after step 5. Include worker, prerender and planned model consumers. Release only with output and sitemap parity. No second database or payload. |
| [Headers](../add-security-headers/tasks.md) | Independent review can start now. Require candidate checks for workers, WASM, embeds and assets before enforcement. Any confirmed incident takes precedence. |
| [Structured data](../add-entity-structured-data/tasks.md) | Reuse canonical identity from 10 and verified facts from 7. Check rendered graph and visible facts together. |
| [Artwork](../complete-entity-artwork-pipeline/tasks.md) | Resume from completed evidence checks. Preserve verified art and confirm runtime availability before expanding coverage. |
| [Social images](../add-per-entity-og-images/tasks.md) | After identity and artwork settle. Measure complete build cost, asset count and deployment limits before enabling. |

### Remaining shared reads

The shared game model still owns D7. The altar and drop work covers one pair of consumers. Keep the parent open. Route entry enumeration, connection ownership, HTTP status and presentation assets stay with the host. A SQL occurrence alone does not establish duplicate behavior.

| Order | Consumers and next comparison |
| --- | --- |
| 1 | Professions own metadata, tracking, gather and chest yields and recipe providers. Compare Mining, Radiant Seeker, Slayer and Fishing before the other nine. |
| 2 | Item sources, remaining monster contexts, chest and gathering popups and recipe pages need paired checks for eligibility, quantities, seasons and redaction. Include source tables over one page. |
| 3 | Quest, faction and NPC pages and map details need common requirements, objectives, providers and reward links. Preserve hidden objectives and placement identity. |
| 4 | Zones and spawn lists need the same placement and subzone facts as map selection. Skills and mechanics need shared effect and rank reads before calculator adoption. |

Use the same database with both executors. Compare complete page payloads and rendered links before removing each local projection. Extend the browser import boundary to each new shared entry. Check static rows and hydrated navigation separately.

## P3 · Player planning and travel

[Shared game model](../plan-shared-game-model/design.md#order-of-work) owns the dependency order. Work on stable IDs, encoded-size measurements and the character contract can start independently of D7. [Objective and gear trials](../trial-character-objectives-and-gear/tasks.md) start separately after the character store and planner respectively. Keep the saved objective outside the quest chain layout. Gate trip-grouped acquisition on D7 and planner acceptance. Treat the Afallon coverage pattern, Bloodline validation, Erenshor per-character objectives and Idle Raiders preview and undo as design references. Validate local game behavior independently.

[Wayfinding](../add-map-wayfinding/tasks.md) may research directed movement in parallel. Do not start routing implementation until its evidence gate passes. Retain unknown connectivity instead of inferring walkability from zone membership.

## Release evidence

- Run focused checks per slice and the repository release gate for the integrated candidate. Record source and game revision, data and build identity, test command, result, failing example and any unverified surface. Keep private captures under the working-file convention in CONTRIBUTING.md.
- Repeat dark at 390 × 844 and 1440 × 900 on home, Items, Mining, Experience, Urzak, Iron Ore resource, Iron Ore item, Inventory, Shadowstrike, Fishing and the selected Urzak map. Compare light mobile and the affected light desktop routes. Add 360 and 430 for responsive changes. Exercise keyboard, touch, no-script fallbacks and cache states. A clean automated scan alone is insufficient.
- Track time to actionable details separately from target visibility, query counts and transfer size. Compare equivalent data, browser, device and cache state. Preserve the prior release for rollback. Revert the affected slice if the candidate corrupts identity, suppresses known facts or loses navigation.
- Reconcile active tasks and archive evidence when an owner finishes. Update links to the archive and advance the next unblocked slice. Do not mark unrelated behavior complete because a planning record moved.

## Current queue after #181

[Finish player journeys](../archive/2026-12-23-finish-player-journeys/tasks.md) owns the follow-up to 22c76ad1. Fix standing and merchant access first, then Back navigation, crafting continuity, search, farm and quest comparison, table and entity presentation. Pull the mechanics guide work into this cycle. Twilight Forest already has searchable offers. Extend the pilot instead of rebuilding it.

Next evaluate static same-slot comparisons and reputation goals. Keep character-aware swaps and target damage behind the shared model, and travel optimization behind the wayfinding evidence decision. Retain the prior data migration and release obligations.

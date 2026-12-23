## 1. Item details

- [x] 1.1 Start with Bellflower. Prioritize sources and uses, retain tooltip and facts, and show vendor, gathering and rotating market conditions with direct actions.
- [x] 1.2 Test equipment, consumables, boss drops, quest items, missing evidence and long lists. Preserve sorting, static navigation, quantities and probability context.

## 2. Profession layout

- [x] 2.1 Align section, heading and step spacing across all guides. Balance wide steps and timing data without changing reading order.
- [x] 2.2 Verify anchor navigation, calculator interaction, disclosure and wrapping on desktop and phones.

## 3. Verification

- [x] 3.1 Record visual and interaction checks including dark laptop, wide desktop, tablet, phone, light and static cases.

## 4. Contextual evidence

- [x] 4.1 Distinguish gameplay risks from text errors. Keep the specific consequence visible and link to stable reports.
- [x] 4.2 Keep observed and reviewed builds separate. Test report navigation, expanding steps and accessing screenshots with scripts disabled.
- [x] 4.3 Use one dated arrow observation across items, recipes and map popups. Keep unconfirmed item sources separate from defects.

## Local evidence for game 0.10.8.0

- Desktop first. Checked the Bellflower source panel and uses, armor and merchant presentations in Chromium at 1280, 1440 and 1920. Compared 320, 390 and 840 widths, both color schemes across the sample and static navigation at 390 and 1440. Recipe amounts and quest level sorting, stock disclosure, map and Back, hover and touch currency links, drop pagination and the Valaark round trip were exercised.
- All 13 profession guides had 32 px between major sections at the three desktop widths and 24 px at narrower widths. Checked Fishing anchor arrival, opening rods and changing and resetting skill. The guide introductions preserve reading order.
- Checked all 1,972 built item pages across 24 types for one main heading, matching tooltip availability and local image references. The 36 augment records and four random items with no tooltip retain their structured content.
- Repeated a 44-item sample on the production build at 1280 dark, 320 dark and 840 light. Included long names and tooltips, faction and token offers, redacted currency, quest requirements, uncertain sources, altar rewards, armor sets and large drops. No document or comparison table overflow. At 320 long breadcrumbs still truncate while the page heading wraps. This is Chromium emulation, not physical-device coverage.
- Website checks passed with zero Svelte diagnostics, 1,774 tests and a production build covering 4,436 canonical routes and ten paginated lists. Keep release and production verification separate.
- On fd7e7d9b all 98 preview checks passed, including static crafted profession links, source and currency navigation, recovery, desktop and phone map arrivals and the warm service worker.

## Contextual evidence checks

The local production build passed nine focused preview checks covering pack quantities, map links, source coverage, report links, screenshots and footer navigation. The report index retains ten stable anchors and 22 local screenshots. Chromium checks covered dark 1280 and 320 and light 840 on that build, plus 1440 and 390 with and without scripts during development. The game observations retain their original builds. Merchant delivery remains open in explain-acquisition-evidence task 1.3.

## Player decisions

- [x] P1.5 Plan recipe quantities. Scale ingredients for a target quantity after owned materials and batch yields. Preserve unlocks, failure costs and uncertain outputs. Use profession chances and skill gates, show expected failures and compare the rounded average with the smallest budget giving at least 90% completion at fixed skill.

- [x] P2.1 Explore a region. Pilot Twilight Forest and compare a dungeon. Surface relevant levels, encounters, gathering, quests, services and connections above complete directories.

- [x] P2.2 Prepare for a boss. Make spawn requirements, defenses, abilities, mechanics and loot directly reachable. Keep Lord Vaelric’s goblets separate from skills.

- [x] P2.3 Prepare for a quest chain. Identify start, objectives, hand-in, rewards and unlocks. Sum only verified consumed items and distinguish checks and alternatives.

- [x] P2.4 Compare many sources. Narrow Sapphire sources by relevant conditions. Preserve complete lists and restrict repeated-kill estimates to independent eligible kills with stable odds.

- [x] P3.1 Compare class progression. Pilot Rogue skill unlocks and rank deltas using verified prerequisites and equipment restrictions.

See [local guide verification](../../plan-compendium-delivery/guide-verification.md) for scope, assumptions and remaining trials.

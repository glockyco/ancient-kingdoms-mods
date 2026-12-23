## 1. Item details

- [x] 1.1 Start with Bellflower. Prioritize sources and uses, retain tooltip and facts, and show vendor, gathering and rotating market conditions with direct actions.
- [x] 1.2 Test equipment, consumables, boss drops, quest items, missing evidence and long lists. Preserve sorting, static navigation, quantities and probability context.

## 2. Profession layout

- [x] 2.1 Align section, heading and step spacing across all guides. Balance wide steps and timing data without changing reading order.
- [x] 2.2 Verify anchor navigation, calculator interaction, disclosure and wrapping on desktop and phones.

## 3. Verification

- [x] 3.1 Record visual and interaction checks including dark laptop, wide desktop, tablet, phone, light and static cases.

## Local evidence for game 0.10.8.0

- Desktop first. Checked the Bellflower source panel and uses, armor and merchant presentations in Chromium at 1280, 1440 and 1920. Compared 320, 390 and 840 widths, both color schemes across the sample and static navigation at 390 and 1440. Recipe amounts and quest level sorting, stock disclosure, map and Back, hover and touch currency links, drop pagination and the Valaark round trip were exercised.
- All 13 profession guides had 32 px between major sections at the three desktop widths and 24 px at narrower widths. Checked Fishing anchor arrival, opening rods and changing and resetting skill. The guide introductions preserve reading order.
- Checked all 1,972 built item pages across 24 types for one main heading, matching tooltip availability and local image references. The 36 augment records and four random items with no tooltip retain their structured content.
- Repeated a 44-item sample on the production build at 1280 dark, 320 dark and 840 light. Included long names and tooltips, faction and token offers, redacted currency, quest requirements, uncertain sources, altar rewards, armor sets and large drops. No document or comparison table overflow. At 320 long breadcrumbs still truncate while the page heading wraps. This is Chromium emulation, not physical-device coverage.
- Website checks passed with zero Svelte diagnostics, 1,774 tests and a production build covering 4,436 canonical routes and ten paginated lists. Keep release and production verification separate.
- On fd7e7d9b all 98 preview checks passed, including static crafted profession links, source and currency navigation, recovery, desktop and phone map arrivals and the warm service worker.

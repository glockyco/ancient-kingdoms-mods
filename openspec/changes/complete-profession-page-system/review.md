# Profession guide review for 0.10.8.0

Reviewed the local production build through b797c9f8. These measurements describe the current export. Tests should use the current projection when checking inventory size.

| Guide | First section heading on phone | Phone screens | Desktop screens |
| --- | ---: | ---: | ---: |
| Mining | 563 px | 4.93 | 3.21 |
| Radiant Seeker | 485 px | 4.46 | 2.84 |
| Slayer | 537 px | 4.81 | 3.34 |
| Fishing | 459 px | 5.23 | 3.46 |

The table measures hydrated dark pages at 390 × 844 and 1440 × 900. Each header explains the payoff before the first section. Chromium covered both sizes in both themes, dark phones at 360 and 430 pixels wide, and both reference sizes in dark mode without JavaScript. No page overflowed horizontally. These are emulated viewports.

## Reading and interaction

Keep the payoff, controls, live results and labeled graph together. Preserve exact thresholds and distinguish an unavailable attempt from an attempt that can no longer raise skill. Give long selections room to wrap outside the native control. Use native disclosures for secondary inventories and verify keyboard scrolling within wide tables.

- Mining shows five pickaxes and five ores. Changing tools changes the available tiers. At full skill no ore grants skill. Reset restores the starter tool and zero skill.
- Radiant Seeker shows 6% Aether and 87.5% skill gain at the Fire Goblin starting value. At the cap Aether reaches 25% and skill gain stops.
- Slayer has 153 prerendered rows. Their first monster links match the complete database ID set. Hydration shows 20. Checked the Boss filter, search for the final target, 499 versus 500 credited kills, direct mastery entry, cap and reset.
- Fishing has 9 rods, 23 spots, 24 lower-tier item links, 7 trash items, 13 foods and 14 potions. The starter rod at zero skill gives 80% success and 52% skill gain per timely Tier I cast. The Tier II fixture gives 30% and 19.5%. Checked keyboard and touch navigation, native disclosures and arrow-key table scrolling with and without scripts.

## Verification

The focused suite passed 39 tests across nine files. The metadata test compares both database engines with the export. Project lint, checks, citations and build passed. The browser checks in website/scripts/check-preview.mjs cover the calculator defaults and interactions. Repeat visual review when changing the shared layout or curve.

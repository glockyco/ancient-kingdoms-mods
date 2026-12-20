## 1. Define and measure the viewport

- [ ] 1.1 Record the visible rectangle, target bounds and control hit areas for a boss, grouped ore, quest givers and an unpositioned entity. Add geometric assertions for initial and settled content.
- [ ] 1.2 Compare overview treatments on the same crowded zones. Record the chosen density behavior and verify layer membership and keyboard reachability.

## 2. Deliver and verify

- [ ] 2.1 Implement compact arrival, measured camera padding and explicit-camera precedence. Test image resize, expansion, collapse, orientation, manual pan, Back and Forward.
- [ ] 2.2 Exercise direct, list and search entry at 360, 390, 430 and 1440 CSS pixels in dark mode, with a light pass. Verify focus, hours, patrol, controls and access to the full details after zoom.

## Evidence from 20 December 2026

The compact sheet and measured bottom padding are implemented. The fit test reserves the covered height. Chromium showed 304 CSS pixels of sheet height at 390 × 844 with the Urzak marker centred around y=270. Urzak, Iron Ore and Kill Urzak kept over 60% of the viewport free at 360 × 800, 390 × 844, 430 × 855 and 700 × 390. Expansion, collapse and focus worked on all three. The explicit (1300, 650, 1) camera survived rotation and Back from The Lone-lands. Forward reopened the zone.

Grouped ore still overlaps at overview zoom. Compare density treatments before changing layer visibility or picking. Finish the target geometry, late resize, manual movement and entry-path matrix before closing these tasks.

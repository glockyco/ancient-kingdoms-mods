## 1. Define and measure the viewport

- [x] 1.1 Record the visible rectangle, target bounds and control hit areas for a boss, grouped ore, quest givers and an unpositioned entity. Add geometric assertions for initial and settled content.
- [x] 1.2 Compare overview treatments on the same crowded zones. Record the chosen density behavior and verify layer membership and keyboard reachability.

## 2. Deliver and verify

- [x] 2.1 Implement compact arrival, measured camera padding and explicit-camera precedence. Test image resize, expansion, collapse, orientation, manual pan, Back and Forward.
- [x] 2.2 Exercise direct, list and search entry at 360, 390, 430 and 1440 CSS pixels in dark mode, with a light pass. Verify focus, hours, patrol, controls and access to the full details after zoom.

## Evidence from 20 December 2026

On the production build at 81b7aa8a the compact drawer started at y=512, 540 and 547 for 360 × 800, 390 × 844 and 430 × 855. Projecting the game coordinates through the saved camera at 390 gave Urzak at (195, 270), 22 Iron Ore nodes at x=79–311 and y=44–495, and five quest givers plus Urzak at x=72–318 and y=44–495. Dracolyte Guardian retained View Details without an invalid Focus action. The preview regression checks the settled rectangle and minimum 24 × 24 Focus button at each size.

At zoom −2 the model compared circular icon overlaps among elite, fabled and boss spawns in Old Valorath, Twilight Forest, The Forgotten Catacombs and Despair. Scaling to half size reduced overlapping pairs from 36 to 11. Grouping by 32 px cells would have put 22 individuals behind groups. Scaling leaves layer membership intact. The browser paged through all 203 viewport entries in batches of 40 or fewer and selected by keyboard.

Expansion, collapse and focus worked on the boss, item and quest. After Focus, dragging changed the camera from (231.8, −429) to (213.8, −443.5) and resizing preserved it. An explicit (1300, 650, 1) view survived rotation and Back from The Lone-lands. Forward reopened the zone.

The release preview now holds tiles and database requests until the initial Urzak fit, then checks the loaded view. In a separate Chromium run the expanded phone and desktop portraits reserved 112 px before and after delayed decoding. The camera stayed unchanged. Collapsing and turning from 390 × 844 to 700 × 390 and back restored the compact fit.

Direct links, filtered Monsters list via detail, and in-map search passed at 360, 390, 430 and 1440 in dark mode and 390 and 1440 in light mode. Focus and Close measured at least 24 × 24. After Focus and wheel zoom the details still showed the 08:00–22:00 window and 21 patrol points, and View Details opened Urzak. At 1440 the marker was clear of both panels around (692, 450). A fresh desktop deep link need not serialize its implicit camera into the URL.

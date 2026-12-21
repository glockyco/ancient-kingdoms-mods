# Map interaction audit · 21 December 2026

**Release decision.** Prioritize direct selection, readable highlights and constrained layouts ahead of further popup and decoration extraction. The existing camera and keyboard checks remain useful. Passing them did not establish that people could identify an icon, hit it or distinguish neighboring spawns.

## Direct observations

Tested the live 0415f8d9 site with dark Chromium, mouse and emulated touch. Coordinates and dimensions below are CSS pixels. These checks do not cover actual finger accuracy, Safari, stylus input or assistive technology.

1. [Overview](https://ancient-kingdoms.compendiums.org/map?x=4.3&y=-325.7&z=-1.48). With default layers, a press 12 px right of Urzak's projected center left the map without a selection. Pressing the center opened Urzak. Repeated on 360×800, 390×844, 768×1024 touch and 1440×900 mouse at device pixel ratios 3, 2, 2 and 1 respectively. This samples one direction on a large icon. It does not measure a universal hit radius.
2. [Overlapping bosses](https://ancient-kingdoms.compendiums.org/map?x=1014.2&y=113.3&z=-2.44). After loading, hover and click at both projected centers on 1440×900 identified Chieftain Grukk. Karnok the Warden was inaccessible at his own center. Centers differ by 1.43 px at this zoom, 7.75 at zoom 0 and 15.51 at +1. A fixed increase to every hit radius would compound ambiguous picks. At this camera Urzak and Vaeloria are also within 15 px of Grukk.
3. [Selected Grukk](https://ancient-kingdoms.compendiums.org/map?x=1014.2&y=113.3&z=-2.44&entity=chieftain_grukk&etype=monster). Both white group and yellow primary outlines surround an approximately 15 px badge. The gold outer edge spans about 46 px. Fills tint the symbol, neighboring icons and terrain. On a 320×568 screen the restored center is about 5 px from the left edge, clipping the ring. At 390×844 the compact drawer leaves substantial map space. Preserve deliberate camera coordinates. Offer a visible recenter action when clipped.
4. **Tablet and landscape.** At 768×1024 a 280 px sidebar and 320 px card leave 152 px between them. At 844×390 the card covers x=508–828 and y=16–346. Opening Markers in view covers x=296–552 and y=74–374, overlapping 44 px of the card and hiding the selected location. The list reports 142 entries, including points behind overlays. The first result was Fungus Overlord in Trolls Cave, unrelated to the selected pair. A distance-to-canvas-center list is a poor substitute for picking at the pointer.
5. [Layer changes](https://ancient-kingdoms.compendiums.org/map?x=231.8&y=-429&z=0&entity=urzak_the_untamed&etype=monster). Turning off Bosses removed Urzak's badge but left the double ring, patrol line and details. A retained selection can help people following links. Show it as an identifiable selection independent of the enabled layer. Keep the saved filter intact and make clearing the selection predictable.

## Estimated crowding

Counted default marker centers returned by every page of markersInViewport using the release database and measured canvas dimensions. For each marker, count it once if any neighbor is closer than the sum of their painted circle radii. Estimate radii from registry diameters, zoom clamp and the 60/64 atlas circle. Counts include obscured markers. These are geometric estimates, not click failure rates.

| Viewport | Canvas width | Overview overlapping / total | Grukk view overlapping / total | Grukk view with neighbor within 24 px |
| --- | ---: | ---: | ---: | ---: |
| 320×568 | 320 | 34 / 118 | 72 / 92 | 92 |
| 360×800 | 360 | 38 / 136 | 84 / 111 | 110 |
| 390×844 | 390 | 38 / 139 | 88 / 120 | 120 |
| 768×1024 | 488 | 42 / 164 | 105 / 149 | 145 |
| 844×390 | 564 | 36 / 112 | 105 / 142 | 137 |
| 1440×900 | 1160 | 64 / 203 | 150 / 203 | 198 |

## Implementation findings

- In website/src/lib/map/layers.ts, createEntityLayer halves 16–32 px icons at zoom −1 and below. In icons.ts the glyph occupies 55% of that box, roughly 4.4–8.8 px at overview. At zoom 0 and above the icon stops growing. The scatterplot fallback uses a separate radius. The map uses default zero additional picking radius and dispatches a single picked object. A non-pickable ring cannot expand activation.
- getRingRadius uses the full registry radius at every zoom. The primary adds another 4 px. Group, primary, related and hover highlights render above markers. Hover uses the same yellow as the primary and paints last despite a comment saying otherwise. These states can obscure one another. The primary also uses the chosen popup representative when search selected a group. Distinguish a known placement from an arbitrary representative.
- The 768 px breakpoint enables desktop cards and hover regardless of the remaining canvas or pointer capability. Popup focus and close buttons use 24 px boxes. Treat touch tablets and landscape phones as constrained layouts even when wider than the breakpoint. Test pinch, drag and accidental activation near popup actions on real devices.
- golden.test.ts pins half-size icons and pixel-based primary rings. It verifies layer properties and paint order. Add observable checks for glyph legibility, ring bounds, overlap resolution and direct input before altering those expectations. Cover the fallback, hidden layers, same-position spawns and exact versus group links.

## Acceptance approach

Compare the existing overview with readable individual icons at sparse locations and count markers for dense groups. Keep distinct underlying identities and keyboard access. Zoom a group to its bounds when that separates it. At coincident positions or maximum zoom provide a location-scoped choice using the existing accessible list, with name, type, zone and placement context. The prior prohibition on a separate stacked picker need not prevent scoping the list. Compare by successful target choice, misses, false positives, actions required, readable terrain and frame cost. Retain the current URL and filtering contracts. No implementation was selected by this audit.

## Earlier count-marker trial (superseded)

The observations above describe the previous release. On the local branch, isolated badges are 26–32 CSS px and the activation diameter is 44 px. A painted badge takes precedence in an overlapping margin. Ambiguous margins and count badges open the scoped list. No layer is enabled by selection. Direct picks identify a primary placement, while a group representative supplies details only. Iron Ore exposed overlapping full-size rings on hidden sources. Hidden secondary sources now get compact location marks, and visible groups share an outline at their anchor. Very close sources can still merge visually until zoomed.

### Evidence

- Chromium on the built Worker, dark 1440×900 mouse and 390×844 emulated touch. At the two original cameras, pressed the projected Grukk group center and 12 px to its right. At zoom 0, +1 and +3, pressed Urzak at center and offsets (18, 0), (0, −18), (−13, 13), (0, 18). All 38 attempts reached the expected group or individual, with zero misses and zero wrong selections. This is a sample, not a population error rate. Unit tests check eight directions inside and outside 22 px, coincident rows, group splitting, disabled layers, fallback geometry and outline precedence.
- The release check uses database coordinates, a fresh first press, the scoped list, Escape, Grukk and Karnok, and Back/Forward. Supplemental checks covered group zoom, pinch and drag without activation, drawer expansion/collapse, hidden Bosses, the dark map under a light page and a real 2× Chromium tab zoom (1440×900 to 720×450 CSS px). Widths included 320, 360, 390, 720, 767, 768, 769, 844, 1024 and 1440. The zoomed view kept Urzak above the drawer and allowed expansion and collapse.
- The 203 default placements at −2.44 render as 33 groups and five singles. At −1.48 there are 56 groups and 34 singles, at 0 there are 31 and 138, at +3 one and 201. The initial density pass averaged 0.13–0.17 ms over 30 iterations per camera with defaults and 2.4–6.2 ms with 5,802 rows. This measures JavaScript layout only, before adding the reverse group index. It does not measure total frame time or mobile GPU cost.
- Playwright WebKit also exercised direct selection at 390 and 1440. Physical finger accuracy, stylus input, device Safari, assistive technology and sustained mobile GPU performance remain unverified. Keep these distinct from simulated touch and browser-engine coverage.

On the build from this trial, a scripted 40-step mouse drag at the overview sampled requestAnimationFrame intervals in Chromium. At 1440×900, 114 intervals had median 16.7 ms, p95 16.8 ms and maximum 33.4 ms. At 390×844, 39 intervals had median and p95 16.7 ms and maximum 16.8 ms. Both moved the camera without selection. These are browser callbacks during a short gesture, not a count of frames delivered by a physical display.

## Individual colors with a location chooser (chooser superseded)

The player review rejected the count treatment because it obscured category colors. Keep all eligible rows in the point layers at their true coordinates and preserve the selected symbol above its neighbors. Overlap is an intentional tradeoff. Resolve ambiguity only at the press location. A single painted hit takes precedence over extra margins. Several painted hits open the location list, ordered by proximity and paint priority. Empty space outside the margins leaves point selection alone. Selection outlines follow individual positions. Hidden secondary sources keep their compact marks.

The earlier count distributions, screen captures and timing measurements describe the discarded trial.

On the revised Worker build, Chromium passed the overlap list, zoom to locations, pan or pinch without activation, off-center selection and compact or desktop controls at 320×568, 390×844, 844×390, 767×900, 768×1024, 769×900, 1024×768 and 1440×900. The tablet used light mode. A real Chromium 200% zoom check passed. The Grukk center at −2.44 offered Grukk, Karnok and Urzak, with their own category colors and coordinates. WebKit exercised Grukk, Karnok, Escape, Back and Forward at 390 and 1440. A transient tile error during WebKit navigation did not recur on a traced repeat. Physical-device checks remain outstanding.

## Current interaction after player review

Keep every colored marker. Automatic disambiguation added an unwanted intermediate action, so the scoped list, nearest-location sorting for that list and its zoom control have been removed. The ordinary Markers in view list remains opt-in and includes location context. A press uses the topmost enabled point picked by the renderer. If no point covers the pixel, the nearest eligible center within 22 CSS px wins. Drag and pinch cancellation still apply.

At the Grukk camera (174.54, −463.55, −2.44), Urzak's badge covers Grukk's center. Desktop hover identified Urzak at the center and Grukk six pixels left and four up. Direct clicks and emulated taps confirmed both without a list. At (175.8, −455.9, +3) one press opened Karnok. The preview exercises these same locations, off-center Urzak, Back and Forward. Chromium and Playwright WebKit passed the 390 and 1440 width checks. Exactly coincident placements can remain visually covered at maximum zoom. Use the independent marker list for those entries.

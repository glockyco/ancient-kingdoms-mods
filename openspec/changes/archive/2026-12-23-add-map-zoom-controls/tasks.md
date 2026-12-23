## 1. Viewport Controls

- [x] 1.1 Add Zoom in and Zoom out buttons to `website/src/routes/map/+page.svelte`. Apply camera updates through the existing viewport path; verify both preserve center and selection, and stop at zoom -3 and 4.
- [x] 1.2 Give the map container a named, focusable region and visible keyboard focus. Verify the browser accessibility tree exposes the region and Tab reaches it.
- [x] 1.3 Add focused-region Plus/Equal, Minus, and arrow-key navigation without changing global search or Escape handling. Verify pan ends when input ends and viewport URLs update; typing in search and popup controls does not move the map.

## 2. Verification

- [x] 2.1 Exercise both zoom endpoints and rapid successive inputs in the actual map. Verify buttons disable at endpoints, keyboard input clamps, and viewport state remains consistent with wheel and touch zoom.
- [x] 2.2 Inspect and use the controls at 1440×900 and 390×844 with a map popup or mobile drawer open. Verify accessible names, touch targets, focus ring, and absence of overlap with other controls.

- [x] 2.3 Reconcile the existing arrow-key and plus/minus support with the new buttons before implementation. Verify a single step per keypress, no duplicate handler, compact drawer clearance and control access after rotation.

## Candidate verification on 21 December 2026

Chromium at 390 × 844 and 1440 × 900 exercised tab focus, a single keyboard step, rapid input to −3 and 4, disabled buttons, pan, preserved selection, 44 px controls and camera URLs. Deck keyboard handling is disabled so only the focused region handles keys. A separate touch pinch moved zoom from 0 to 1.64 and wheel from 0 to 0.87. Rotated to 844 × 390 with Urzak selected and tapped Zoom in. Selection and center persisted and zoom moved from 1 to 2.

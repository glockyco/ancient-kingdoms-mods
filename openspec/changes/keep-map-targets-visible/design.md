## Context

At 390 × 844 the Urzak drawer covered the selected marker. Overview icons obscured terrain. Focus on Map restored context only after another action.

## Decisions

Use the measured visible rectangle after the drawer settles. Default to a compact summary with name, zone, hours where known, Details and Focus. Let an intentional expansion cover the map. Preserve explicit saved camera state and user pans. Fit on a new selection, rotation or collapse only when the camera is still following that target. Give explicit x/y/zoom precedence on a shared view and offer Focus without rewriting history.

Compare lower icon density at wide zoom with group counts that zoom to bounds on activation. Select by legibility and access to individual markers. No stacked-marker picker. Never suppress the selected marker, silently change filters or lose keyboard access. Keep the zoom buttons in add-map-zoom-controls and the physical identity rules in complete-map-registry-ownership.

## Failure cases

For a multi-location target fit its relevant bounds at the available zoom limits and retain a way to inspect each location. For nonspatial selections show a truthful summary without a fabricated point. Restore existing layer rendering independently if the density treatment harms access.

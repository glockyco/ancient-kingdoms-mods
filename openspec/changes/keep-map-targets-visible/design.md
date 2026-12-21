## Context

At 390 × 844 the Urzak drawer covered the selected marker. Overview icons obscured terrain. Focus on Map restored context only after another action.

## Decisions

Use the measured visible rectangle after the drawer settles. Default to a compact summary with name, zone, hours where known, Details and Focus. Let an intentional expansion cover the map. Preserve explicit saved camera state and user pans. Fit on a new selection, rotation or collapse only when the camera is still following that target. Give explicit x/y/zoom precedence on a shared view and offer Focus without rewriting history.

The [direct input review](interaction-audit.md) rejected shrinking icons to half size. Keep isolated badges at 26–32 CSS pixels. Group nearby visible placements in world space at quarter zoom steps, using a real placement as the anchor. Recompute on a zoom step, filter or selection change. Panning alone leaves the groups stable. Prioritize a selected placement, followed by marker paint order. A count opens the existing marker list scoped to its members, with a separate Zoom to group action. Keep the full keyboard list and its paging available when the scoped view closes. Coincident placements remain reachable at maximum zoom.

Use the same geometry for drawing and activation. A painted icon wins over neighboring hit margins. An ambiguous margin offers all candidates. Treat pointer cancellation, a second contact and drags as camera input. Direct activation should not depend on GPU timing. Preserve zone, discovery and travel geometry picks behind point targets. A single high-contrast hollow ring identifies the active badge, including when a filter hides its source.

Show side-by-side controls only with sufficient space for both panels and a usable canvas. Use compact controls on tablets and short landscape displays. Never suppress the selected marker, silently change filters or lose keyboard access. Keep the zoom buttons in add-map-zoom-controls and the physical identity rules in complete-map-registry-ownership.

## Failure cases

For a multi-location target fit its relevant bounds at the available zoom limits and retain a way to inspect each location. For nonspatial selections show a truthful summary without a fabricated point. Restore existing layer rendering independently if the density treatment harms access.

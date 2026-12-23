## Context

After the design-system work, the 390px Items view offers 324px for a 1,090px table. Quality consumes the first 120px. The name ends just before the fade, but a selected stat ends 79px beyond the viewport. The mobile sample contained 23 horizontal scroll regions across 11 routes.

## Decisions

On narrow Items screens lead with name and show rarity beneath it. Keep required level or a chosen comparison stat beside it when available. Preserve user-selected columns, sort semantics, visible headers and keyboard reading order. Do not silently drop fields. Long names wrap. Fade only genuinely clipped secondary content. Keep wide screens dense.

Keep one semantic row and one set of sort controls across breakpoints. Stack cells through layout so prerendered pages, late data and restored filters follow the same reading order. Preserve independent quality sorting and hiding.

Use the existing URL state. The Iron Ore Back journey already passed. Protect it. For long guides, pilot compact return links to the existing contents on Inventory. Reuse overflow and focus behavior from consolidate-website-design-system. Preserve monster, NPC and zone layouts and the single filter row contract.

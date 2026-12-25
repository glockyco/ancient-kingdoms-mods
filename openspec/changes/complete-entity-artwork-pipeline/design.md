## Context

`visual_assets` holds nine `item/treasure_map` rows. The [entity artwork design](../archive/2026-09-28-specify-entity-artwork/design.md) owns paths and encoding.

## Decisions

Read `public_path`, `width` and `height` for the item in its loader. Never derive a picture's existence from a predictable URL. Show the picture in the existing treasure location card, at its recorded proportions.

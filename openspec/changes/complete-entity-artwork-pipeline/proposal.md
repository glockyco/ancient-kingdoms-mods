## Why

The database publishes nine treasure-map pictures, but the pages of those maps do not show them. A player comparing a map in the bags with the site has only its name.

## What Changes

- Show the recorded picture in the treasure location card of a treasure map's item page, and leave the card as it is when a map has no picture.

Profession icons and zone pictures were part of this change and are live. The site uses captured zone scenes instead of the thumbnails first planned.

## Impact

`website/src/routes/items/[id]/+page.server.ts` and `+page.svelte`.

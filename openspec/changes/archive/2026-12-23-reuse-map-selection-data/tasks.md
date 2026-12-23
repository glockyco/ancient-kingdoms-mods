## 1. Baseline and reproduce

- [x] 1.1 Instrument query counts and repeated sequences for Iron Ore and Pack 100 Arrows on matched builds with identical database, viewport, worker and cache conditions. Keep the existing single-run query counts separate from timing distributions. Capture matched cold and warm browser timings, response bytes and peak retained models.
- [x] 1.2 Use deferred promises to finish A after B, close, Back and retry. Test both successful and rejected late requests. Keep the existing late quest retry preview tests. Also cover same-ID reselection and Back while a newer request is pending.

## 2. Share and verify

- [x] 2.1 Thread the selection lifetime through async resolvers, item and quest popups and history. Reuse completed data without a session-wide cache.
- [x] 2.2 Compare highlights, drops, usage, redactions and nonspatial cases against fixed database fixtures. Assert one acquisition traversal per item selection independently of incidental SQL counts.
- [x] 2.3 Repeat matched browser runs. Record median and range, investigate regressions, and check that repeated selections release old data.

## Evidence from 20 December 2026

On the local development server, the observed worker query count for Iron Ore fell from 213 to 108 and Pack 100 Arrows from 145 to 74. These are individual traces. The database test checks one acquisition traversal and compares popup data against an independent read for both items. The model belongs to the active selection. Matched timing distributions, retained memory, remaining fixture parity and overlapping selection tests are still open.

## Selection parity on 21 December 2026

Seven fixed database cases compare popup details, item uses and visible locations from the retained model to independent reads. Each selection plus popup must load exactly one model. The cases cover Iron Ore, the 25 and 100 arrow packs, Festive Cookie, Ferryman's Knot, Valaark's Worldheart and the Ashen Magus armor set bonus. The 100 pack retains the Wandering Merchant offer. That NPC has no fixed spawn. The crafting locations remain eligible. The hidden Worldheart placement and the nonspatial set bonus both have no highlight.

Use the parent of `9a0a0551` for pre-reuse comparison and verify equivalent data and asset inputs first. Only the matched measurements can close 1.1 and 2.3.

## Matched map measurements on 21 December 2026

Compared isolated source snapshots of `ae23569b` and `9a0a0551` using the same installed dependencies, development server configuration, tiles and byte-identical database. Chromium used a dark 390 × 844 touch viewport with the service worker blocked. The database response was 4,551,402 bytes and SQLite WASM was 1,213,472 bytes in both development builds. Each cold visit downloaded each binary once. These numbers exclude other requests and do not estimate production transfer sizes.

For each item and revision, discard a warmup pair and alternate revision order over three pairs. Cold opens a new context and warm reloads the URL in that context. Count SQL and parameter pairs sent to the worker. Measure navigation to the first animation frame with Sold By and View Details in the drawer. Times are milliseconds, median (minimum–maximum).

| Item | Revision | Queries / distinct pairs | Cold | Warm reload |
| --- | --- | --- | --- | --- |
| Iron Ore | Before | 213 / 108 | 5996 (5050–6401) | 5675 (4466–8231) |
| Iron Ore | After | 108 / 108 | 5724 (4711–6238) | 4429 (4079–5238) |
| Pack 100 Arrows | Before | 145 / 74 | 5512 (4890–8088) | 5009 (4494–5629) |
| Pack 100 Arrows | After | 74 / 74 | 6067 (4670–6780) | 6034 (5579–6641) |

The pack reload median increased by 1025 ms. Local builds and browser checks overlapped some runs, so these navigation samples cannot establish a release speedup or explain the increase. To isolate selection work, alternate seven timed Back operations per build after warmup, keeping the worker, page and renderer alive. Start from the closed drawer, restore the item, wait for the same two labels, then go Forward to the closed drawer. Iron Ore went from 56 (42–61) to 28 (23–32) ms and 212 to 107 queries. Pack 100 Arrows went from 33 (21–57) to 24 (16–28) ms and 144 to 73 queries. The extra traversal disappeared. Repeat full navigation on a quiet production preview before claiming a cold-load improvement.

In separate runs force collection through Chromium DevTools and count objects owning `methodViews`, `inputsByGroup` and `outputsByMethod` at settled selection, Close, Back and Forward. Release the inspector object group between samples. Both items showed 0/0/0/0 before reuse and 1/0/1/0 after reuse. This measures retained models at those boundaries, excluding transient allocations during assembly. Out-of-order completions are covered separately in 1.2.

## Delayed navigation on 21 December 2026

Production preview deliberately interrupts the first database request and holds the retry with a deferred promise. The quest cases close Urzak and select Grimble Stonegear before releasing the retry. Both late success and failure preserve the new entity and omit the previous objective. The item cases close Iron Ore and use Back to restore the same ID while the retry is pending. Releasing it successfully or rejecting it and retrying restores Rurik Ironbeard and the camera URL. Forward closes the drawer without a phantom selection. These cases use real browser history, the database worker and a loopback preview.

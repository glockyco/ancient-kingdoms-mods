## 1. Baseline and reproduce

- [ ] 1.1 Instrument query counts and repeated sequences for Iron Ore and Pack 100 Arrows on matched builds with identical database, viewport, worker and cache conditions. Keep the existing single-run query counts separate from timing distributions. Capture matched cold and warm browser timings, response bytes and peak retained models.
- [ ] 1.2 Use deferred promises to finish A after B, close, Back and retry. Test both successful and rejected late requests. Keep the existing late quest retry preview tests. Also cover same-ID reselection and Back while a newer request is pending.

## 2. Share and verify

- [x] 2.1 Thread the selection lifetime through async resolvers, item and quest popups and history. Reuse completed data without a session-wide cache.
- [x] 2.2 Compare highlights, drops, usage, redactions and nonspatial cases against fixed database fixtures. Assert one acquisition traversal per item selection independently of incidental SQL counts.
- [ ] 2.3 Repeat matched browser runs. Record median and range, investigate regressions, and check that repeated selections release old data.

## Evidence from 20 December 2026

On the local development server, the observed worker query count for Iron Ore fell from 213 to 108 and Pack 100 Arrows from 145 to 74. These are individual traces. The database test checks one acquisition traversal and compares popup data against an independent read for both items. The model belongs to the active selection. Matched timing distributions, retained memory, remaining fixture parity and overlapping selection tests are still open.

## Selection parity on 21 December 2026

Seven fixed database cases compare popup details, item uses and visible locations from the retained model to independent reads. Each selection plus popup must load exactly one model. The cases cover Iron Ore, the 25 and 100 arrow packs, Festive Cookie, Ferryman's Knot, Valaark's Worldheart and the Ashen Magus armor set bonus. The 100 pack retains the Wandering Merchant offer. That NPC has no fixed spawn. The crafting locations remain eligible. The hidden Worldheart placement and the nonspatial set bonus both have no highlight.

Use the parent of `9a0a0551` for pre-reuse comparison and verify equivalent data and asset inputs first. Only the matched measurements can close 1.1 and 2.3.

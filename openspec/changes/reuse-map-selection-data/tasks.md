## 1. Baseline and reproduce

- [ ] 1.1 Instrument query counts and repeated sequences for Iron Ore and Pack 100 Arrows on matched builds with identical database, viewport, worker and cache conditions. Keep the existing single-run query counts separate from timing distributions. Capture matched cold and warm browser timings, response bytes and peak retained models.
- [ ] 1.2 Use deferred promises to finish A after B, close, Back and retry. Test both successful and rejected late requests. Keep the existing late quest retry preview tests. Also cover same-ID reselection and Back while a newer request is pending.

## 2. Share and verify

- [x] 2.1 Thread the selection lifetime through async resolvers, item and quest popups and history. Reuse completed data without a session-wide cache.
- [ ] 2.2 Compare highlights, drops, usage, redactions and nonspatial cases against fixed database fixtures. Assert one acquisition traversal per item selection independently of incidental SQL counts.
- [ ] 2.3 Repeat matched browser runs. Record median and range, investigate regressions, and check that repeated selections release old data.

## Evidence from 20 December 2026

On the local development server, the observed worker query count for Iron Ore fell from 213 to 108 and Pack 100 Arrows from 145 to 74. These are individual traces. The database test checks one acquisition traversal and compares popup data against an independent read for both items. The model belongs to the active selection. Matched timing distributions, retained memory, remaining fixture parity and overlapping selection tests are still open.

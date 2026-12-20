## 1. Baseline and reproduce

- [ ] 1.1 Instrument query counts and repeated sequences for Iron Ore and Pack 100 Arrows on one build. Capture matched cold and warm browser timings, response bytes and peak retained models.
- [ ] 1.2 Use deferred promises to finish A after B, close, Back and retry. Test both successful and rejected late requests.

## 2. Share and verify

- [ ] 2.1 Thread the selection lifetime through async resolvers, item and quest popups and history. Reuse completed data without a session-wide cache.
- [ ] 2.2 Compare highlights, drops, usage, redactions and nonspatial cases against fixed database fixtures. Assert one acquisition traversal per item selection independently of incidental SQL counts.
- [ ] 2.3 Repeat matched browser runs. Record median and range, investigate regressions, and check that repeated selections release old data.

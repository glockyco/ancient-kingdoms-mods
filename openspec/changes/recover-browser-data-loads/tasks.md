## 1. Reproduce the observed failures

- [ ] 1.1 Add worker tests for rejected initialization, concurrent requests, fatal error, late replies and retry. Check genuinely empty results and optional icon failures separately.
- [ ] 1.2 Use browser interception to fail the first database request and separately all list requests until retry. Capture the initial failures and verify the no-script list fallback.

## 2. Restore useful states

- [ ] 2.1 Repair db.worker.ts and db.ts lifecycle handling. Exercise preload and demand arriving together and assert no unbounded retry.
- [ ] 2.2 Handle pending, failed and ready states in the map route, EntityPopup, ItemPopup and QuestPopup. Verify keyboard activation, live status and retained deep links.
- [ ] 2.3 Handle loadItemList rejection in the mounted Items route, retaining crawlable rows. Restore search, sort and pagination after success.

## 3. Prove recovery

- [ ] 3.1 Rehearse Urzak, Iron Ore and Kill Urzak in a built preview with cold and warm caches. Test repeated failure, offline then reconnect, Back, and a superseding selection. Assert no unhandled rejections.

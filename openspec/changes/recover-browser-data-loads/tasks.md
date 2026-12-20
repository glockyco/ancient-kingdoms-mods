## 1. Reproduce the observed failures

- [ ] 1.1 Add worker tests for rejected initialization, concurrent requests, fatal error, late replies and retry. Check genuinely empty results and optional icon failures separately.
- [x] 1.2 Use browser interception to fail the first database request and separately all list requests until retry. Capture the initial failures and verify the no-script list fallback.

## 2. Restore useful states

- [x] 2.1 Repair db.worker.ts and db.ts lifecycle handling. Exercise preload and demand arriving together and assert no unbounded retry.
- [ ] 2.2 Handle pending, failed and ready states in the map route, EntityPopup, ItemPopup and QuestPopup. Verify keyboard activation, live status and retained deep links.
- [ ] 2.3 Handle loadItemList rejection in the mounted Items route, retaining crawlable rows. Restore search, sort and pagination after success.

## 3. Prove recovery

- [ ] 3.1 Rehearse Urzak, Iron Ore and Kill Urzak in a built preview with cold and warm caches. Test repeated failure, offline then reconnect, Back, and a superseding selection. Assert no unhandled rejections.

## Evidence from 20 December 2026

The worker tests cover shared initialization, rejection, empty results, termination and replacement. The map starts preload and demand against the same worker. Interception showed bounded failure and successful user retry. The local production preview checks cover repeated failures on Items, Urzak, Iron Ore, Kill Urzak and The Lone-lands. Items keeps server rows and pagination and restores the Iron Ore search. In development, dismissing a pending quest retry kept the drawer closed and cleared the entity from the URL after both a late success and a late rejection.

Still exercise isolated optional icon failure, a late reply from a retired worker, live announcements, filter sorting and pagination together, superseding selections, and the warm and offline cases. The interception checks block service workers.

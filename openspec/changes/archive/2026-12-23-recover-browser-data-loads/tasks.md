## 1. Reproduce the observed failures

- [x] 1.1 Add worker tests for rejected initialization, concurrent requests, fatal error, late replies and retry. Check genuinely empty results and optional icon failures separately.
- [x] 1.2 Use browser interception to fail the first database request and separately all list requests until retry. Capture the initial failures and verify the no-script list fallback.

## 2. Restore useful states

- [x] 2.1 Repair db.worker.ts and db.ts lifecycle handling. Exercise preload and demand arriving together and assert no unbounded retry.
- [x] 2.2 Handle pending, failed and ready states in the map route, EntityPopup, ItemPopup and QuestPopup. Verify keyboard activation, live status and retained deep links.
- [x] 2.3 Handle loadItemList rejection in the mounted Items route, retaining crawlable rows. Restore search, sort and pagination after success.

## 3. Prove recovery

- [x] 3.1 Rehearse Urzak, Iron Ore and Kill Urzak in a built preview with cold and warm caches. Test repeated failure, offline then reconnect, Back, and a superseding selection. Assert no unhandled rejections.

## Evidence from 20 December 2026

Worker tests distinguish an empty result from a failed lookup, exercise shared preload and demand, ignore retired replies, and retry optional icons. The first production rehearsal exposed a separate failure fetching the SQLite WebAssembly module. The worker now fetches and checks the response before initializing SQL.js.

Chromium on the production build at 81b7aa8a exercised repeated failures, keyboard retry, status feedback, retained URLs, superseding a pending quest retry with both late outcomes and list controls after recovery. The intercepted cases block service workers. A separate service worker run visited Urzak, Iron Ore and Kill Urzak with one database download and read the cached data offline.

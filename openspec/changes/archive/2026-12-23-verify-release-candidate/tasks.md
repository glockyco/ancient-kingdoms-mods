## 1. Build the gate

- [x] 1.1 Map existing production commands and generated inputs. Add a dry rehearsal and manifest binding tests including changed input, dirty source, stale assets, missing database, skipped tests and invalid signature.
- [x] 1.2 Wire the complete local website suite, production build, current metadata checks, preview and signature verification into production before the only upload step. Prove with an upload spy that each failed stage stops it.

## 2. Rehearse player journeys

- [x] 2.1 Test search for Iron Ore, resource to Mining, list filters and Back, Kill Urzak to boss and map, Pack 100 Arrows, 404 response and no-script links on the built candidate. Cover dark phone and desktop and light smoke tests.
- [x] 2.2 Add interrupted data, retry, late selection and viewport regressions as their owners land. Check keyboard, explicit camera and warmed worker behavior. Keep the fixture subset in CI.
- [x] 2.3 Exercise a passing no-upload run and controlled failures. Document prerequisites, evidence location, authorized smoke test and rollback in CONTRIBUTING.md and link the update skill.

## Evidence from 20 December 2026

The upload command and pnpm verify:release share the production checks. CONTRIBUTING.md describes preparation, private evidence, post-deploy checks and rollback. Fixture tests use isolated keys and an upload spy. A dirty checkout stopped before preparation. The first local build caught a WebAssembly download failure during the browser checks.

At 81b7aa8a the clean rehearsal passed preparation, input checks, 1,626 tests, production build and Chromium journeys. Signature verification blocked the unsigned candidate.

At bd78b88a, the signed no-upload rehearsal for game 0.10.7.4 passed all eight stages. The full suite passed 1,626 tests. The production build validated ten paginated lists. Chromium exercised the compact map geometry and warm service worker cache alongside the recovery and navigation journeys. The built mod signature passed verification and the final check confirmed unchanged source, inputs and output. The private report records the digests. Any deployment requires a fresh run.

## Asset review on 21 December 2026

A Git-ignored Finder file under static reached the built Worker assets. The output check now rejects Finder metadata, AppleDouble sidecars and Thumbs.db at any depth alongside raw databases. Preserve legitimate .well-known files. Tested the rejection on the affected output before moving the local file out of static. Repeat the signed rehearsal before promotion.

## P1 promotion on 21 December 2026

At 0415f8d9 both signed runs passed the asset guard, production build, preview, signature and identity checks. The deploy run also passed upload. The private reports agree on all source digests. See [production checks](../../plan-compendium-delivery/tasks.md).

Under heavy local load database tests timed out. Setting VITEST_MAX_WORKERS=1 preserved all tests and deadlines. A separate local preview connection reset after title validation stopped promotion before upload. A fresh full run passed. For future diagnostics, preserve failed test summaries in the private evidence and identify the failing local request path without exposing sensitive data or retrying failed assertions.

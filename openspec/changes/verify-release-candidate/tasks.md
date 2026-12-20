## 1. Build the gate

- [ ] 1.1 Map existing production commands and generated inputs. Add a dry rehearsal and manifest binding tests including changed input, dirty source, stale assets, missing database, skipped tests and invalid signature.
- [ ] 1.2 Wire the complete local website suite, production build, current metadata checks, preview and signature verification into production before the only upload step. Prove with an upload spy that each failed stage stops it.

## 2. Rehearse player journeys

- [ ] 2.1 Test search for Iron Ore, resource to Mining, list filters and Back, Kill Urzak to boss and map, Pack 100 Arrows, 404 response and no-script links on the built candidate. Cover dark phone and desktop and light smoke tests.
- [ ] 2.2 Add interrupted data, retry, late selection and viewport regressions as their owners land. Check keyboard, explicit camera and warmed worker behavior. Keep the fixture subset in CI.
- [ ] 2.3 Exercise a passing no-upload run and controlled failures. Document prerequisites, evidence location, authorized smoke test and rollback in CONTRIBUTING.md and link the update skill.

## Evidence from 20 December 2026

Run `pnpm --filter website check:preview` after a local production build. It starts and closes an isolated loopback preview. See CONTRIBUTING.md for browser setup. Coverage includes intercepted requests, keyboard retry, static Items, mobile details, layer controls, camera history and rendered Experience label sizes. This command does not bind artifacts, check signatures, exercise service worker caches or authorize uploads. The release gate and remaining journeys are open.

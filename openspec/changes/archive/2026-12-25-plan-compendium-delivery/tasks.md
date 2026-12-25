## 1. Establish the queue

- [x] 1.1 Review the 17 original active changes, retire the superseded planning record through transfer and identify one owner per audit finding.
- [x] 1.2 Separate hard dependencies from parallel discovery. Preserve the shared model and wayfinding evidence gates.

## 2. Reconcile release outcomes

- [x] 2.1 Verify P0 browser recoveries and the candidate rehearsal against recorded inputs. Update links after the owning changes archive.
- [x] 2.2 Verify the P1 phone and desktop matrix, query traces, coverage decisions, title report and release results.
- 2.3 Reconcile the remaining P2 owners with shipped and deferred scope. Confirm that shared reads and migration checks have a continuing owner. Moved to `plan-shared-game-model` 6.4a, which owns the remaining shared reads.
- 2.4 Reassess the P3 trials after their prerequisites. Record the decision on each pilot and routing feasibility before retiring this coordination record. Dropped. The trials and routing were withdrawn before they started.

## P0 release on 20 December 2026

Production runs de94529a for game 0.10.7.4. The first deployment stopped in local preview while resuming delayed map requests. PR #175 fixed the browser test. The next run passed the complete gate including 1,626 tests, browser recovery and geometry cases, signature, artifact identity and upload. The private release report confirms that the database, lockfile, images and tiles matched the earlier signed rehearsal. Post-merge CI passed.

The new Worker received all traffic. The public home version, Iron Ore to Mining link, Urzak marker, loaded loot and patrol passed in dark 390 and 1440 and light 390 Chromium sessions. The served manifest and signature matched the built files and verified against the release public key. Keep the release reports private. When archiving the three P0 changes, update the queue links to the archived paths.

## P1 local evidence on 21 December 2026

At a25a89ed the release rehearsal passed 1,717 website tests, production build and 72 preview checks. The unsigned candidate failed at signature verification. Artifact identity and upload did not run. The separate repository gates passed 712 pipeline tests, 148 subtests, 816 .NET tests, clean-checkout, documentation, type, lint, formatting, citation and redaction checks. The later output hygiene check adds its own test. The signed release below supersedes this rehearsal.

The follow-up build with the asset guard passed 1,718 tests across 153 website test files, type checking, lint and formatting. The built Worker passed all ten pagination walks and the canonical title gate. The only removed asset was .DS_Store. Among 18,669 retained assets, only the generated sitemap manifest changed digest. A final Chromium matrix covered 26 routes in dark and light at 390 × 844 and 1440 × 900. All 104 checks reported zero document overflow and no automated accessibility violations. The only document 404 was the intended unknown route. These checks do not replace the signed candidate rehearsal.

## P1 release on 21 December 2026

PR #176 merged at 0415f8d9 for game 0.10.7.4. The signed rehearsal and deployment each passed 1,718 tests and 72 preview checks. The title audit found 4,434 canonical pages, four aliases and no duplicate groups. Cloudflare routed all traffic to e08f879f-3768-45ab-8069-4db5614e9a7c. The previous working deployment was da4c30fd-cafb-46a7-b110-f39c91ad5e91.

On the public domain Chromium passed dark 390×844 and 1440×900 and light 390×844. Checked the home version, reports, nine coverage links, Iron Ore item and mineral titles, 80% per attempt versus 100% on success, Mining navigation, Urzak’s patrol and loot, compact drawer placement, zoom and 404 recovery. All 30 downloaded files matched the deployment build, including the signed manifest and signature, four mod paths, compressed database and search index and 22 report images. The release key verified the manifest. The database omits items.comments.

## Release of individual map markers and item navigation

PR #177 merged at 7a944471 for game 0.10.7.4. The merged tree matched the reviewed branch. CI passed before and after merge. The signed release command passed 1,733 tests, the production build, 77 Chromium checks, mod signature verification and final identity checks before upload. Cloudflare routed all traffic to be228304-e38b-4fed-ac4c-48a6131bd81d. The previous working version was e08f879f-3768-45ab-8069-4db5614e9a7c.

Live Chromium checks passed in dark mode at 390×844 and 1440×900 and light mode at 390×844. Verified neutral catalog links and written quality, reports, coverage, Iron Ore probabilities, Mining, Urzak, zoom and 404 recovery. Direct input opened the foreground marker at two nearby pixels and Karnok at inspection zoom, including history on phone and desktop. The 30 checked asset paths matched local output, including both copies of each mod, the manifest, signature, database, search index and report images. The release public key verified the manifest.

The extra no-upload rehearsal repeated the deployment gate. For routine promotions use the signed deployment command directly after CI, then verify traffic and smoke-test the live site. Use a separate rehearsal when checking the release mechanism itself or when publication is not authorized.

## Integrated releases through 22 December 2026

PR #178 shipped the map registry, stable direct selections and shared altar and drop reads at cffa4a6c. PR #180 shipped game 0.10.8.0 at cf4d42a9 with Pocket Compendium 1.6.7. The signed gate passed 1,767 website tests, 4,436 canonical pages, preview, signatures and artifact identity. Early rollout requests returned mixed versions. Two subsequent production runs passed at 390 dark and light and 1440 dark, including encounter and portrait navigation, Hardcore, Bard, market, Mining and Urzak. Both runs verified the manifest and four download paths. Issue #179 is closed.

## Continuing checks

- During the next game update, compare changed game rules against all guide surfaces, search text, calculators and exported artwork. Record discrepancies and check the rendered result. Preserve the observed build for evidence that could not be reproduced. Owned by the `update-game-version` skill.
- Before and after storage changes record database and search bytes, time to usable detail and peak memory for cold and warm Items, Urzak and profession journeys. Keep device, cache state and dataset comparable. Moved to `prune-unread-database-data`.

## Entity usability follow-up

- Verify [item and profession journeys](../2026-12-23-improve-entity-reading/tasks.md) on the integrated candidate. Shipped and exercised with the releases since 2026-12-23.
- [x] Extend the Twilight Forest pilot through [player journeys](../2026-12-23-finish-player-journeys/review.md). Check local offers, return navigation, merchant gates and zone fallbacks.
- Verify remaining boss navigation and accessible stats separately from the completed quest pilot. Check desktop comparison and touch discovery separately. Not verified separately. No defect is known.
- Reconcile the remaining guide, reference and home work with the P2 domain migrations before starting the planning trials. Dropped with the planning trials.

## Player decisions

- [x] Verify the [Hunter comparison](../2026-12-23-complete-profession-page-system/tasks.md) against overlapping spawn levels and unchanged hides on the integrated candidate.
- [x] Trace Goat Shank through Hunter, map and monster loot. Verify the baseline and distinct placement links in the [local production preview](../2026-12-23-complete-profession-page-system/review.md).
- [x] During guide review, compare one timed cast with one successful hook and one harvest attempt with one successful harvest. Carry results through to the item pages and fix discrepancies with the owning change. Avoid repeating a calculator where a direct link answers the question.

## Guide cycle integration

- [x] P1 Compare [gathering](../2026-12-23-complete-profession-page-system/tasks.md) and [recipe](../2026-12-23-improve-entity-reading/tasks.md) results across guide, item and map. Verify assumptions and recovery.
- [x] P2 Exercise zone, encounter, quest and source journeys together while preserving inventories.
- [x] P3 Check the class pilot and [model prerequisites](../../plan-shared-game-model/tasks.md) before the equipment trial and target combat comparison. Record remaining limits for each [decision](design.md#current-guide-cycle).

See [local guide verification](guide-verification.md) for scope, assumptions and remaining trials.

- [x] P1 [Simplify reference pages](../2026-12-23-simplify-reference-pages/tasks.md) across guides and entity lookups.

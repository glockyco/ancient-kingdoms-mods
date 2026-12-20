## 1. Establish the queue

- [x] 1.1 Review the 17 original active changes, retire the superseded planning record through transfer and identify one owner per audit finding.
- [x] 1.2 Separate hard dependencies from parallel discovery. Preserve the shared model and wayfinding evidence gates.

## 2. Reconcile release outcomes

- [x] 2.1 Verify P0 browser recoveries and the candidate rehearsal against recorded inputs. Update links after the owning changes archive.
- [ ] 2.2 Verify the P1 phone and desktop matrix, query traces, coverage decisions, title report and release results.
- [ ] 2.3 Reconcile the remaining P2 owners with shipped and deferred scope. Confirm that shared reads and migration checks have a continuing owner.
- [ ] 2.4 Reassess the P3 trials after their prerequisites. Record the decision on each pilot and routing feasibility before retiring this coordination record.

## P0 release on 20 December 2026

Production runs de94529a for game 0.10.7.4. The first deployment stopped in local preview while resuming delayed map requests. PR #175 fixed the browser test. The next run passed the complete gate including 1,626 tests, browser recovery and geometry cases, signature, artifact identity and upload. The private release report confirms that the database, lockfile, images and tiles matched the earlier signed rehearsal. Post-merge CI passed.

The new Worker received all traffic. The public home version, Iron Ore to Mining link, Urzak marker, loaded loot and patrol passed in dark 390 and 1440 and light 390 Chromium sessions. The served manifest and signature matched the built files and verified against the release public key. Keep the release reports private. When archiving the three P0 changes, update the queue links to the archived paths.

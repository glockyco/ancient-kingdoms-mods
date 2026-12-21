# Tasks

## Evidence review

- [x] 0.1 Reconcile the README with the report files, their observed builds, screenshot references and existing notes.
- [ ] 0.2 Verify each of the 24 cited screenshots for private or suppressed information before moving it. Exclude both retired character creation images. Retain the old evidence in history.
- [ ] 0.3 Check the candidate separately for each report. Record current, fixed or unresolved with the supporting observation or source. Preserve the observed build when later code inspection alone supports a rule. Avoid a current warning without current support.

## 1. Defect registry and evidence

- [ ] 1.1 Add the typed defect registry module with the fields from design.md and verify `pnpm check` passes with the module and its type exported.
- [ ] 1.2 Recount the reports at implementation time (11 at audit). Move each confirmed report into a registry entry, rewriting it player facts first, keeping steps, expected behaviour, cause and confirmed version, and dropping the process records design.md lists. Verify that every report in `docs/game-bugs/` has exactly one entry by comparing the two lists.
- [ ] 1.3 Move the screenshots the reports cite into `website/static/images/game-bugs/` with captions in their entries, and verify every image an entry names exists and every moved image is named by an entry.

## 2. Known Bugs page

- [ ] 2.1 Add the `/known-bugs` route rendering every entry under its own anchor, with page metadata, and verify in the browser that each entry shows its summary, workaround, steps, cause, images and confirmed version.
- [ ] 2.2 Register the page in site search through the `page(...)` builder and in `scripts/build-sitemap-manifest.mjs`, and verify that a search for "bug" returns the page and that the built sitemap lists it.
- [ ] 2.3 Add one link to the existing siteLinks in SiteFooter.svelte. Verify both home variants and About expose it exactly once and the map stays footer-free.

## 3. In-context notes

- [ ] 3.1 Add `GameBugNote` on the existing `Alert` component, taking an entry id and an optional body, and verify that an unknown id fails `pnpm check`.
- [ ] 3.2 Review five report references across Death, Experience, Inventory and skill detail. Replace applicable warnings with GameBugNote, preserving Source comments and removing migrated Markdown paths. Verify Inventory retains separate backpack and potion warnings where supported, and the same veteran defect links from both affected routes.
- [ ] 3.3 Review each remaining report without a direct reference (seven at the December review) against the pages that describe the affected rule, add a note where a page states the rule the defect changes, and verify each added note in the browser.

## 4. Workflow and documentation

- [ ] 4.1 Update `.agent/skills/game-defect-reports/SKILL.md` to record a defect as a registry entry with its evidence in the site's assets, and verify `pnpm check:docs` passes.
- [ ] 4.2 Update `.agent/skills/update-game-version/SKILL.md` to recheck registry entries, remove fixed entries with their notes, and update confirmed versions, and verify `pnpm check:docs` passes.
- [ ] 4.3 Point `.agent/skills/project-documentation/SKILL.md` and `ARCHITECTURE.md` at the registry, delete `docs/game-bugs/`, and verify all active workflow and site references resolve to the new owner. Keep historical evidence in archived records intact.

## 5. Integration

- [ ] 5.1 Run the release gate from `CONTRIBUTING.md` and verify it passes, including `pnpm build`.

## 6. Verify evidence before migration

- [ ] 6.1 Before section 1 migration reconcile reports, evidence, current game code and affected surfaces. Repeat observations for changed or ambiguous behavior using the scratch workflow. Keep unresolved update checks open.

## Reconciliation on 21 December 2026

All eleven report filenames match the index links. The index's version paragraph still includes Bandages and the character creator. Those reports were removed in a7653122 and 7986a2a6 respectively. The second commit also removed the Druid warning. Neither retired issue belongs in the registry. Two leftover class-switch images, numbered 1 and 3, have no active citation. The other 24 files each belong to one report.

| Observed game version | Steam build | Reports and cited image counts |
| --- | --- | --- |
| 0.9.31.0 | 24925347 | Mercenary energy (0) |
| 0.9.34.0 | 25548782 | Adventurer’s Guide (1), backpack (3) |
| 0.9.35.1 | 25863605 | Resurrection (0), two-point veteran ranks (3), dungeon potion (1) |
| 0.9.35.5 | 25927597 | Archer Shot (2), Light of the Heavens (2), Shadowstrike (2) |
| 0.9.37.2 | 26187479 | Fisherman’s costume slots (8), Beryllium Pickaxe (2) |

The two numeric reports without images need their measured outcomes in text. The five route references cover four distinct reports. The backpack observation is part of a mixed Source comment. Preserve its game member when removing the report path.

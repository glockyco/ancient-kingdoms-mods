# Tasks

## Evidence review

- [x] 0.1 Reconcile the README with the report files, their observed builds, screenshot references and existing notes.
- [x] 0.2 Verify each of the 24 cited screenshots for private or suppressed information before moving it. Exclude both retired character creation images. Retain the old evidence in history.
- [x] 0.3 Check the candidate separately for each report. Record current, fixed or unresolved with the supporting observation or source. Preserve the observed build when later code inspection alone supports a rule. Avoid a current warning without current support.

## 1. Defect registry and evidence

- [x] 1.1 Add the typed defect registry module with the fields from design.md and verify `pnpm check` passes with the module and its type exported.
- [x] 1.2 Recount the reports at implementation time (11 at audit). Move each confirmed report into a registry entry, rewriting it player facts first, keeping steps, expected behaviour, cause and confirmed version, and dropping the process records design.md lists. Reconcile every report in `docs/game-bugs/` to one current entry, unresolved historical observation or documented retirement.
- [x] 1.3 Move the approved screenshots for retained reports into `website/static/game-bugs/` with captions in their entries, and verify every image an entry names exists and every moved image is named by an entry.

## 2. Known Bugs page

- [x] 2.1 Add the `/known-bugs` route rendering every entry under its own anchor, with page metadata, and verify in the browser that each entry shows its summary, workaround, steps, cause, images and confirmed version.
- [x] 2.2 Register the page in site search through the `page(...)` builder and in `scripts/build-sitemap-manifest.mjs`, and verify that a search for "bug" returns the page and that the built sitemap lists it.
- [x] 2.3 Add one link to the existing siteLinks in SiteFooter.svelte. Verify both home variants and About expose it exactly once and the map stays footer-free.

## 3. In-context notes

- [x] 3.1 Add `GameBugNote` on the existing `Alert` component, taking an entry id and an optional body, and verify that an unknown id fails `pnpm check`.
- [x] 3.2 Review five report references across Death, Experience, Inventory and skill detail. Replace applicable warnings with GameBugNote, preserving Source comments and removing migrated Markdown paths. Verify Inventory retains separate backpack and potion warnings where supported, and the same veteran defect links from both affected routes.
- [x] 3.3 Review each remaining report without a direct reference (seven at the December review) against the pages that describe the affected rule, add a note where a page states the rule the defect changes, and verify each added note in the browser.

## 4. Workflow and documentation

- [x] 4.1 Update `.agent/skills/game-defect-reports/SKILL.md` to record a defect as a registry entry with its evidence in the site's assets, and verify `pnpm check:docs` passes.
- [x] 4.2 Update `.agent/skills/update-game-version/SKILL.md` to recheck registry entries, remove fixed entries with their notes, and update confirmed versions, and verify `pnpm check:docs` passes.
- [x] 4.3 Point `.agent/skills/project-documentation/SKILL.md` and `ARCHITECTURE.md` at the registry, delete `docs/game-bugs/`, and verify all active workflow and site references resolve to the new owner. Keep historical evidence in archived records intact.

## 5. Integration

- [x] 5.1 Run the release gate from `CONTRIBUTING.md` and verify it passes, including `pnpm build`.

## 6. Verify evidence before migration

- [x] 6.1 Before section 1 migration reconcile reports, evidence, current game code and affected surfaces. Repeat observations for changed or ambiguous behavior using the scratch workflow. Keep unresolved update checks open.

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

## Candidate evidence on 21 December 2026

Compared the exported data for 0.10.7.4 (Steam 27455029) and its game sources with each report. These are source and data checks. The table above remains the record of observed game sessions. Preserve those dates and versions on any migrated evidence. Reproduce uncertain outcomes in the current client before describing them as current.

| Report | Candidate disposition and evidence |
| --- | --- |
| Archer Shot | The reported missing separator is fixed in the exported English template. It has three spaces between Bow and the range placeholder. ScriptableSkill.AlignCastRangeWithResourceCost returns the range unchanged without a cost placeholder. Exclude the old warning and screenshots from current publication. |
| Adventurer’s Guide | The cause remains. Adrenaline Rush still has spaces before the cooldown placeholder. ScriptableSkill.NormalizeCooldownColumn replaces them with a position tag and GameWikiContent removes the tag with an empty replacement. Recheck in-game layout before quoting an affected count. |
| Beryllium Pickaxe | The exported tooltip still spells the word intrincate. |
| Fisherman’s costume | Both exported tooltips say Chest. Hat and trousers have the actual slot fields Head and Legs respectively. |
| Mercenary energy | Player still increases multiplierEnergy. Energy.max returns base energy plus component bonuses without reading that multiplier. |
| Backpack | PlayerInventory.OnDragAndDrop_InventorySlot_InventorySlot still checks destination greater than 24. The exact first-slot loss needs a current safe reproduction. Keep the existing precaution. |
| Resurrection | Player still restores Mana from 20 percent of maximum Health in the resurrection handler. Retain the resource cap when describing the result. |
| Veteran ranks | Three current veteran definitions cost two points. PlayerSkills subtracts the cost on upgrade but GetTotalVeteranPoints and ResetVeteranSkillPoints add base ranks. |
| Dungeon potion | PotionItem.Use still calls base.Use before the dungeon restriction. UsableItem.Use removes invisibility. Limit the warning to that branch. |
| Light of the Heavens | The text still says all nearby allies. AreaHealSkill.Apply still filters by runtime type and pet ownership for ordinary area heals. Reconfirm which branch a mercenary cast takes before claiming a current measured result. |
| Shadowstrike | TargetDamageSkill.ApplyDamage still subtracts half the qualifying offhand bonus, rounded up, before applying the percentage. Keep the skill calculation as the single formula owner. |

Distinguish historically reproduced reports from current entries in the migration ledger. Each report needs one explicit disposition. Archive resolved evidence in history, including the two Archer Shot images, rather than counting it as a live warning. A candidate source check never advances the last reproduced version.

## Evidence clearance on 21 December 2026

Reviewed the 24 cited frames against redactions.toml. The visible names are scratch characters, companions and game entities. Chat shows system, combat or NPC text. No private conversations, credentials, suppressed puzzles or unpublished item details were found. All 26 files have a single VP8 image chunk with no embedded metadata. Retain 22 cited frames. The two Archer Shot frames and both uncited character creation frames stay in Git history.

Light of the Heavens exports as area_heal with is_pet_skill, is_mercenary_skill and is_balance_health all false. SkillExporter reads the first two flags directly from the skill. AreaHealSkill.Apply therefore uses its ordinary radius filter. A mercenary caster is a Pet and the player fails both the type and pet checks. This supports the mechanism on 27455029 without re-dating the two measured casts.

## Candidate verification on 21 December 2026

Published ten historical reports and 22 reviewed images in the local build. Verified scriptless report content, local image delivery, search, footer variants and contextual anchor navigation in Chromium. Expanded all reports and decoded the images at 390 × 844 and 1440 × 900 in both themes. Rechecked the long inventory member name and Epic tooltip contrast after fixes. The browser audit found no document overflow or automated accessibility violations on the reviewed pages. Repository checks and the Worker build passed. Keep the release check open until signed verification succeeds. Repeated the backpack observation twice on a disposable scratch warrior on 0.10.7.4 (Steam 27455029). After equipping the starter bag via CmdAddBackpack, raised UIDragAndDropable.OnDrop on the active destination slot with slot 124 as the pointer drag source. Slot 25 refused both drops. Slot 24 accepted both, leaving the bag stored there and reducing accessible capacity from four to zero with both panels open, the storage cells inactive and neither image visible. Restored the test bag with the inventory swap command after each run. These are event-level observations. The pictured build remains 25548782.

The signed deployment at 0415f8d9 passed the full production build and preview. All 22 public evidence images matched. Chromium found ten reports and opened the backpack evidence at both widths.

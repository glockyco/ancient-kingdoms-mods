## 1. Shared title policy

- [x] 1.1 Replace the item-only title method with reviewed family-aware builders in `website/src/lib/server/meta-description.ts`; verify with an item/skill name collision and the `Drakespear` light-weapon case.
- [x] 1.2 Add deterministic collision resolution using verified detail, then placement position, then canonical identity; verify two chests with the same zone and one shared-position edge produce different truthful titles.
- [x] 1.3 Enforce the 60/70-character budget without truncating names or the brand; verify long recipe names and the irreducible-length exception with focused input cases.
- [x] 1.4 Export the English localized names of skills (`ScriptableSkill.cs:LocalizedDisplayName`) and quests (`UIQuests.cs:Update`) as the exporter now does for items, and give the ten mercenary skills and four "Journey into the Frozen Abyss" quests that then share a name with another page distinguishing titles and headings from verified context, not the raw "Mercenary" prefix or "[A]" suffix. Verify the export changes exactly those fourteen names and that each resulting page has a unique, truthful title.

## 2. Route adoption

- [x] 2.0 Resolve list collisions centrally using Seo pagination. Check first, second and final pages, including Items page 99, and forward the same title to social metadata. Retain the list subject, brand and per-page canonical links.

- [x] 2.1 Migrate item, monster, NPC, quest, zone, and skill detail loaders/pages to generated titles; verify their prerendered `<title>` values against their visible identity and loaded fields.
- [x] 2.2 Migrate the shared summon/mercenary pet loader and renderer, altar, gathering-resource, and chest routes; verify canonical fishing variants have distinct titles, aliases keep their first variant's canonical URL, and all chests in Everfrost are distinct.
- [x] 2.3 Review faction, class, recipe, and profession detail routes and all static/overview titles; migrate any collision or unsupported label and verify at least one prerendered page per family.

## 3. Output and interface verification

- [x] 3.0 Include a rendered dynamic home response in collision checks. Require the home brand convention, retain the detail suffix policy and keep canonical counts separate from aliases.

- [x] 3.1 Add a post-prerender title check that compares decoded HTML titles across every indexable canonical page; verify a deliberate cross-family duplicate fails with both URLs reported.
- [x] 3.2 Run the complete prerender with the title check; verify zero duplicate or empty titles, correct brand suffixes, and a justified report for any title above 70 characters.
- [x] 3.3 Inspect representative item, chest, fishing, skill, and quest pages in the browser at 1440 × 900 and 390 × 844; verify the browser tab title matches a truthful page subject and the visible content.

- [x] 3.4 Exercise the two live Iron Ore families and repeated Everfrost chests as regressions. Report canonical denominator, alias exclusions, missing titles, groups and affected pages separately. Feed the failing fixture into verify-release-candidate once the gate lands.

## Candidate verification on 21 December 2026

The English runtime export on Steam 27455029 retained 871 skills and 289 quests. Compared by ID, only ten skill names and four quest names changed within those two files. The first run exposed six random ambient NPC copies. The corrected repeat retained 241 NPC definitions and 238 placements. Of 4,106 exported files only these two JSON files and four NPC portraits differed from the prior session. Reviewed the four sprites. No other JSON changed.

The public database has eight same-name skill pairs and four class variants of Journey into the Frozen Abyss. Use actual pet and summoning relationships and ordered class requirements in headings, lists, search and titles. Never infer ownership from a name or the mercenary skill flag. Normalize whitespace in the gate to catch both Skeleton Archer monsters. Two-route arrows use the distinct public ingredient. A stable reference distinguishes chests with unavailable or identical coordinates.

Final Worker audit counted 4,433 self-canonical static pages plus home, four excluded fishing aliases, zero missing titles, zero duplicate groups, zero affected pages and zero titles above 70 characters. Included all 213 catalog pages. The decoded duplicate fixture reports both paths. The review gate also rejected a 73-character armor title before its redundant type was removed.

At 390 × 844 and 1440 × 900 the dark browser checks compared headings, document titles, social titles and overflow for both Iron Ore pages, Drakespear, two Everfrost chests, a fishing placement, Bone Arrow and the Wizard/Necromancer quest. Earlier raw comparisons missed the trailing space on Skeleton Archer. Collapsing whitespace in the browser-equivalent comparison gave 149 duplicate groups covering 412 canonical pages after pagination and before detail changes.

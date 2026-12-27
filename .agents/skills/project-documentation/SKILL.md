---
name: project-documentation
description: Decide where a fact belongs and keep the documentation true. Use when adding, moving, or editing README.md, CONTRIBUTING.md, ARCHITECTURE.md, a mod's README, a skill, or a docs/ report, or when a task asks to document, record, or explain something.
---

# Project documentation

Each fact is written in one document, and other documents link to it. `pnpm check:docs` enforces the parts a machine can verify.

## Where a fact goes

| The fact | Its home |
| --- | --- |
| What the project is, what the site offers, the published player mods, the shape of the pipeline | `README.md`, the front page. It stays under 1,000 words. |
| How to set up, run a workflow, check, or recover from a failure | `CONTRIBUTING.md` |
| How the parts fit, an invariant the code relies on, a boundary, a cross-cutting concept, a game runtime fact | `ARCHITECTURE.md`. Only what rarely changes. |
| What a mod does, its controls, settings, limits, and requirements | `mods/<Mod>/README.md`, plus one line in `mods/README.md` |
| A step-by-step procedure for recurring work | A skill under `.agents/skills/` |
| Behaviour that must keep working | A test |
| The plan for larger work and its decisions | A change under `openspec/changes/` |
| Why code is written the way it is | A comment beside the code |
| Why a change was made | The commit message |
| A redaction rule and its reason | `redactions.toml` |
| A defect in the game itself | `website/src/lib/data/game-bugs.ts`, through the game-defect-reports skill |
| How to recover from a failure the tool can detect | The tool's error message |

## Writing

For player guides, mod help and examples, use [player-first writing](../player-first-writing/SKILL.md). Keep contributor setup and architecture detail in their own documents.

- Verify every claim against the code or an observation before writing it. Do not introduce a principle, a framing, or a count that the code does not establish.
- Search for the fact first. When it already has a home, link to it.
- Describe current behaviour only. Leave out history.
- Prefer fixing an error message to adding a troubleshooting entry, and fix a defect rather than documenting it as usage.
- Keep sentences short, and use the same term for the same thing.

## Moving or deleting

- Before deleting a document or a section, move any reason the code cannot express to its home.
- Four kinds of reason move: a rejected alternative, an outside constraint, a measurement behind a constant and a deliberate omission. Step lists and progress logs do not.
- Correct or delete a document whose claims are no longer true, also a note, an audit or a dated finding. Open tasks alone do not make a plan stale.
- Repoint every reference to what moved, then search for the old name to confirm none remains.

## Checking

Run `pnpm check:docs`. It reports links, anchors, repository paths, `build-tool` verbs, `pnpm` scripts, and `compendium` commands that do not resolve, mod projects without a README, a front page over budget or without its guide links, and downloads that differ from `website/mod-downloads.json`. It cannot tell whether a sentence is true or in the right document.

## Planning and acceptance

For planned behavior, check active changes and relevant archived decisions first. Extend an existing owner when scope matches. Put cross-change ordering in a planning change and keep each acceptance check with its implementation owner. Moving a task to another change doesn't complete it. Before you tick or drop an old task, look at what was actually checked.

Record why a constraint exists. Describe a check that anyone can repeat and the result to expect, without naming an assistant, a tool's interface or a line number. Keep the rules on scratch data, redactions, sources and who may release. Check a changed plan with `openspec validate <change> --strict`.

## Context

The quest, map and loot views supply facts separately. A returning player needs a small, testable path from objective to reward comparison.

## Decisions

Use plan-shared-game-model D6, D10, D11, D13, D14, D15 and D16. The objective requires stable identities, the local character store, current quest eligibility and working deep links. Comparison also requires planner rules, stat parity and validated equipment constraints. Do not invent a second character store, infer live availability, change the game or require a mod. Reuse existing sharing boundaries and keep personal progress private.

## Trial design

Start from Kill Urzak. Distinguish level, veteran points, daily rotation, eligible givers, active hours and patrol. Manual progress is a player note that only the character it was recorded for shows. Mark an objective whose record changed identity or is missing as unresolved, without guessing a match. Preview a verified drop for one character and report known deltas, unmet requirements and unsupported effects. A known incompatibility blocks Apply. An unverified effect is named without a number. The original equipment stays until the player applies the preview. Apply and undo only in the draft.

## Decision gate

Observe whether players resume the objective, locate the boss, judge an upgrade and restore the draft without repeating search. Record failure points without storing player data. Expand only after both journeys work and game facts are confirmed.

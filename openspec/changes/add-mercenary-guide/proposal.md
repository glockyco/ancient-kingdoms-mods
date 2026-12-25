# Add a guide to choosing mercenaries

## Why

Players asked 417 questions about mercenaries on Discord from January 2025 to November 2026. `/mercenaries` answers those about rules, such as limits, orders and resurrection. The two biggest groups have no answer: which party fits a class (40 questions) and which stats a mercenary's gear needs (35).

## What changes

A page at `/guides/choosing-mercenaries` with the endgame party, whom to hire while leveling, what each class adds with the stats its gear needs, and how to pull one group at a time. The FAQ, search, the footer and `/mercenaries` link to it.

## Out of scope

Damage rankings and gear lists. The rules stay on `/mercenaries`.

## Decisions

- Parties are advice from players and written by hand in `website/src/lib/data/choosing-mercenaries.ts`, with the date and game version they were checked for. Names, pictures and skills come from the database.
- Stat advice follows the game's formulas, because players contradict each other. Ranger mercenaries add 150% of Dexterity to bow damage and 100% of Strength, so Dexterity comes first.

## Evidence

Discord posts since the Bard mercenary's release on 2026-09-26, in `.local/research/2026-11-28-faq-corpus/`. Warrior, Cleric, Druid, Wizard and Bard: tmaysn on 2026-11-14 and 2026-11-16, Dino on 2026-11-20, Siens on 2026-11-03, s4credshell on 2026-10-24. Players of other classes keep Warrior, Cleric and Druid and add a Bard (Jean Badou on 2026-10-26, Red on 2026-10-19, Serani on 2026-11-04) or a Wizard (ChumNasty on 2026-11-02, Raistal on 2026-10-27). Before the endgame only a tank and a healer are treated as required (Tymazen on 2026-10-12, Axel on 2026-11-16). Leaving out the Druid has one supporter (tmaysn on 2026-11-03) against several who tried and failed, so the page doesn't suggest it. Pulling: Mortac on 2026-10-22, OneDown on 2026-06-11.

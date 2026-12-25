# Add a guide to choosing mercenaries

## Why

Players asked 417 questions about mercenaries on Discord from January 2025 to November 2026. `/mercenaries` answers those about rules, such as limits, orders and resurrection. The two biggest groups have no answer: which party fits a class (40 questions) and which stats a mercenary's gear needs (35).

## What changes

A page at `/guides/choosing-mercenaries` with the order in which to hire the first four, a party for each role the player can have, what each class adds with the stats its gear needs, and how to pull one group at a time. The FAQ, search, the footer and `/mercenaries` link to it.

## Out of scope

Damage rankings and gear lists. The rules stay on `/mercenaries`.

## Decisions

- Parties are advice from players and written by hand in `website/src/lib/data/choosing-mercenaries.ts`, with the date and game version they were checked for. Names, pictures and skills come from the database.
- Stat advice follows the game's formulas, because players contradict each other. Ranger mercenaries add 150% of Dexterity to bow damage and 100% of Strength, so Dexterity comes first.

## Evidence

Discord posts from May to November 2026 in `.local/research/2026-11-28-faq-corpus/`: svolthoh on 2026-09-27 (usual endgame party, Rogue to Ranger), tmaysn on 2026-11-03 and 2026-11-16 (Druid until Temple of Valaark gear, party for Old Valorath), Tymazen on 2026-10-12, Faith on 2026-05-21 (healing alone as a Druid), Vormehk and Khaelon on 2026-09-28 (Bard), Jean Badou on 2026-11-08 and 2026-11-27 (Bard's survival, Rogue), Alanight on 2026-11-02 and Axel on 2026-11-16 (Necromancer), Mortac on 2026-10-22 and OneDown on 2026-06-11 (pulling).

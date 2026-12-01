# entity-links Specification

## Purpose
Players recognise items, NPCs and monsters at a glance wherever a page lists them, by the same icon, quality frame and tooltip they see on the entity's own page.

## Requirements

### Requirement: Listed items, NPCs and monsters show their picture

A list, table row or fact whose subject is an item, NPC or monster SHALL link it as an icon link: the item icon with its quality frame and tooltip, or the NPC or monster picture. An entity without a picture SHALL show a placeholder icon, so names stay aligned. Links inside running sentences, a currency inside a price, "+N more" links, inline lines that name several monsters, and item links in map popups SHALL stay text.

#### Scenario: A material list on an item page

- **WHEN** an item page lists the materials of its recipe
- **THEN** each material shows its icon, quality frame and tooltip before its name and amount

#### Scenario: An NPC without a picture sells an item

- **WHEN** a Sold By row names an NPC that has no picture
- **THEN** the row shows a placeholder icon in the picture's place

### Requirement: A monster's type icon has its own column

Where a monster row shows a boss, elite or fabled icon, that icon SHALL take its own column before the monster's picture and name, because two icons before every name read as one cluster.

#### Scenario: Dropped By on an item page

- **WHEN** an item's Dropped By table lists a boss and an ordinary monster
- **THEN** the boss row's type icon sits in a narrow first column and both rows' pictures line up in the Monster column

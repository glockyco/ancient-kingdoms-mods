## Why

114 of 1,452 database columns have no mention in website code. This change set out to prove which of them are unread and to remove them from the schema, the loaders and the redaction rules.

## Decision

Closed without removing anything from `compendium.db`. The unmentioned columns hold 0.5 MB of 32 MB, and dropping the three largest saves 59 KB of a 4.58 MB download. That is too little for a schema change that also touches loaders, validation and redaction.

The browser's copy of the database gives far more. It leaves out the indexes and 12 large columns that only the build reads, which cuts the download from 4.58 MB to 3.49 MB, and `website/scripts/browser-database.mjs` holds the list. `compendium.db` stays complete.

The sitemap no longer depends on the database, because a page's date follows its visible text. The progression tables stay, because the Experience page and the character model in `plan-shared-game-model` read them.

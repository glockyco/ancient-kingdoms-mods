## Context

Interrupting the database download left Urzak’s static summary visible with no indication that drops were missing. Blocking the item list left the toolbar inert and busy. The search worker already releases failed initialization.

## Decisions

Model pending, ready, empty and failed separately. Keep the table’s incomplete-data guard. Let the route own the failed load and retry. Never filter a single page as though it were the full catalog. Support valid empty lists and retain server pagination.

Reset the rejected database promise on failure. On a fatal worker error reject outstanding requests once, retire the failed worker, and lazily create a configured replacement. Guard completions by worker and request identity. Share a retry across concurrent consumers. Avoid automatic retry loops. A failed icon must not erase already available facts.

## Verification and rollback

Use local request interruption against the built site, first without a service worker, then with normal cache behavior. Keep the public database format and URLs unchanged so the previous client can be restored. HTTP document errors remain in add-site-error-page.

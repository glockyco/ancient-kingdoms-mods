# Order of the commits of a game update

Commit each part as soon as its checks pass, in this order:

1. the citations, with any mechanic that has to change with them
2. the names in `lib/game`, and then what the exporter reads and writes
3. each mechanic with its text and snapshots
4. the tests that the new data broke
5. the generated data
6. the redaction lock
7. the map
8. the new version, with `diffodil.done.json`

Each commit has to pass its checks without the later ones. Follow the commit conventions in [CONTRIBUTING.md](../../../../CONTRIBUTING.md#making-changes).

## What the hooks need

The pre-commit hooks read the working tree and not the staged change.

- A staged source file runs `citations check`. Sync the citation lock in the commit that adds its citations, and set the edits of later parts aside while you sync.
- A staged schema, loader or redaction file runs `redactions check`. When the exporter changes the schema or a loader, commit the redaction lock before it, although it comes later in the list.
- The parity hooks regenerate the files in `tests/PocketCompendium.Tests/Fixtures/` from the rebuilt database and fail while a regenerated file is unstaged. Stage a fixture with the first commit that triggers its hook, even when that commit belongs to an earlier part of the list.

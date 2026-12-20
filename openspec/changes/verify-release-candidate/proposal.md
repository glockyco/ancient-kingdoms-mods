## Why

CI lacks the exported database. The website deployment script builds and checks the mod signature but the full data suite depends on a separate local invocation. The audit found user-visible failures after a green suite.

## What Changes

Require candidate-bound verification before production upload. Keep ordinary CI usable without private game data.

## Capabilities

### New Capabilities

- `release-candidate-verification` — Require candidate-bound verification before production upload.

### Modified Capabilities

- `site-deployment` — require successful candidate checks between build and upload.

## Impact

Production command, release checks, local browser rehearsal, CI fixtures, CONTRIBUTING.md and the game-update workflow.

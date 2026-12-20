## Context

CI lacks the exported database. The website deployment script builds and checks the mod signature but the full data suite depends on a separate local invocation. The audit found user-visible failures after a green suite.

## Decisions

Extend site-deployment’s same-run build, link and cache safeguards. Determine production inputs including revision, dirty inputs, lockfile, game version, generated data and public asset digests. Generate required inputs before dependent checks. Verify that tested inputs match the ones used by the build. Bind preview, signature check and upload to the same output digest. Store evidence locally without private files, save content or signing material.

Use a no-upload rehearsal with the same checks. Keep deployment authorization independent. The title gate from distinguish-detail-page-titles becomes mandatory once landed. Check existing metadata and links in the interim. Exercise intercepted failures only on isolated previews. Preserve the existing demo and redirect boundaries.

## Failure and recovery

Fail before upload on missing inputs, failed checks or changed output. Print the failing stage and safe rerun instructions. After an authorized release check public version, a map link and an item. On mismatch use the last known good deployment under the existing authorization process and recheck.

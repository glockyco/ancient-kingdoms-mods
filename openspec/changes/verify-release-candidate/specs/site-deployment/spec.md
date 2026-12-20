## MODIFIED Requirements

### Requirement: A deploy publishes a site built in the same run

`pnpm cf-deploy` SHALL run the production website build before it uploads any file. The command SHALL upload only the exact output that passed release-candidate verification. A failed build, failed check or changed output SHALL stop the command before upload.

Rationale: the command uploaded the build output that was already on disk. A deploy after a source or data change could therefore publish a stale site.

#### Scenario: The build succeeds

- **WHEN** the production build and candidate checks succeed with unchanged output during `pnpm cf-deploy`
- **THEN** the command uploads the output of that build

#### Scenario: The build fails

- **WHEN** the production build fails during `pnpm cf-deploy`
- **THEN** the command stops and uploads no files

#### Scenario: Preview fails after a successful build

- **WHEN** the production output fails the required browser rehearsal
- **THEN** no files are uploaded and the failed check is reported

# release-candidate-verification Specification

## Purpose

Verify the prepared site, downloads and data together before publishing that same output.

## Requirements

### Requirement: Production uploads use tested output

Production publication SHALL require the complete database-backed website suite, same-run build, link checks, preview journeys and valid mod signature against matching inputs and output.

#### Scenario: Changed candidate

- **WHEN** a file changes after preview or a required suite fails
- **THEN** upload is prevented, the failed stage is visible and a fresh run is required

### Requirement: Verification is reproducible without upload

A local rehearsal SHALL exercise the same verification stages without invoking upload and record revision, game version, input and output digests and stage results privately.

#### Scenario: Rehearsal succeeds

- **WHEN** the local candidate passes the required stages
- **THEN** the report identifies the exact candidate and no publication occurs

### Requirement: Public CI is independent of licensed artifacts

Ordinary CI SHALL cover orchestration failure and recovery with synthetic fixtures and verify real exports only in the private release environment.

#### Scenario: Clean checkout

- **WHEN** no game export or signing credentials are present
- **THEN** the synthetic checks run and cannot certify a production candidate

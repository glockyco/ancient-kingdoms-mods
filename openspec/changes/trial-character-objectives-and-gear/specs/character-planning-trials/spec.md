## ADDED Requirements

### Requirement: Objectives remain character specific

A saved objective SHALL retain the selected character, explicit progress and navigation while distinguishing requirements from live availability.

#### Scenario: Return after switching characters

- **WHEN** a player records Kill Urzak, switches characters and returns
- **THEN** only the original character shows that progress and a changed identity is marked unresolved

### Requirement: Comparison is reversible

A gear preview SHALL show verified deltas and constraints, preserve the original until applied and allow undo without modifying game data.

#### Scenario: Invalid or uncertain equipment

- **WHEN** a candidate is incompatible or its effect is unverified
- **THEN** a known incompatibility blocks application and unknown effects are identified without inventing a numeric gain

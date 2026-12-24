# SKADI-004: A new deal replaces the previous hand and clears every discard

## Purpose

Verify that changing rounds on an existing table replaces tiles and clears old discards, including a repeat round with unchanged round index.

## Scope

Skadi's scenario selector, actual Redux updates, existing Babylon table, hand/discard reconciliation, and overlay.

## Preconditions

- The development stack and Fenrir run with SKADI_URL pointing to Skadi's Vite server.
- Each fresh browser context uses 960 by 720 and device scale 1.
- Production builds skip this case.

## Test data

| Input             | Value                                                                                |
| ----------------- | ------------------------------------------------------------------------------------ |
| Previous scenario | after-discard, with public discards 0, 20, 60, 96                                    |
| New scenario      | round-reset: hand 1, 5, 9, 36, 52, 56, 64, 68, 84, 88, 116, 120, 128; drawn tile 132 |
| Round             | Same round index, honba changes from 0 to 1                                          |

## Steps and expected results

| Step | Action                                                       | Expected result                                                                                                        |
| ---- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| 1    | Load after-discard on the existing table and await idle      | All four expected discards are visible in the actual scene.                                                            |
| 2    | Choose round-reset with the scenario selector and await idle | The selected scenario changes without recreating the table.                                                            |
| 3    | Inspect the scene                                            | The hand contains all 14 new tiles in order, no discard remains visible, and exactly 14 visible physical tiles remain. |
| 4    | Capture the table and overlay                                | round-reset.png matches the baseline; no page, console, or game-socket errors occur.                                   |

## Cleanup and isolation

Each context owns a fixture store and scene. No server state is created or cleared. Failure reports include a scene description and image.

## Implementation and coverage

- Status: Implemented.
- Implementation: [skadi-scene.spec.ts](../tests/skadi-scene.spec.ts), `SKADI-004: A new deal replaces the previous hand and clears every discard`.
- Coverage limits: Fixed repeat-round state replacement and visual result. It does not validate Njord round scoring or network recovery.
- Proposed improvements: Round replacement after calls and reconnect snapshots spanning multiple moves.

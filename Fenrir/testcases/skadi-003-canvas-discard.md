# SKADI-003: Selecting a drawn tile in the canvas discards its physical ID

## Purpose

Verify that a pointer click on an actual Babylon tile produces the correct outgoing action and rendered discard.

## Scope

Skadi canvas picking, animation queue, action middleware, fixture echo through the real ingress reducer, and scene reconciliation.

## Preconditions

- The development stack and Fenrir run with SKADI_URL pointing to Skadi's Vite server.
- A fresh context opens the initial-deal scenario at 960 by 720 and device scale 1.
- Production builds skip this case.

## Test data

| Input          | Value                                                         |
| -------------- | ------------------------------------------------------------- |
| Selected tile  | Physical tile ID 0, the initial drawn tile                    |
| Pointer target | Visible tile face projected through the active Babylon camera |

## Steps and expected results

| Step | Action                                        | Expected result                                                                                            |
| ---- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 1    | Await initial scene idle and project tile 0   | A visible hand tile supplies browser coordinates.                                                          |
| 2    | Click those coordinates with the real pointer | Exactly one outgoing discard action records tile 0 and riichi false.                                       |
| 3    | Move the pointer away and await idle          | The human hand contains the other 13 tiles; discard 0 is visible; the test-only discard control is absent. |
| 4    | Capture the table and overlay                 | canvas-discard.png matches the baseline; no page, console, or game-socket errors occur.                    |

## Cleanup and isolation

The discard echo stays inside the fixture transport. Each context owns its store and scene, with no server data. Failures attach the real scene description and image.

## Implementation and coverage

- Status: Implemented.
- Implementation: [skadi-scene.spec.ts](../tests/skadi-scene.spec.ts), `SKADI-003: Selecting a drawn tile in the canvas discards its physical ID`.
- Coverage limits: Drawn-tile selection and physical ID zero. The transport is simulated; SKADI-001 covers real Njord turns.
- Proposed improvements: Selecting a tile from the closed hand, hover appearance, and unavailable-action feedback.

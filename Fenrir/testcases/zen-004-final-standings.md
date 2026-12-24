# ZEN-004: Zen final standings omit coin changes

## Purpose and scope

Verify Skadi's final-results renderer keeps scores and rating visible while
hiding coin gains/losses in Zen mode. This is a scene-harness renderer check.

## Preconditions and test data

Use the development scene harness with Zen enabled and a fresh browser context.
The harness supplies four players, final scores of 42,000/28,000/18,000/12,000,
rating changes, and nonzero coin gains and losses.

## Steps and expected results

| Action                                                         | Expected result                                                                        |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Open the scene and wait for readiness.                         | The table is ready in Zen mode.                                                        |
| Supply the ranked final result and advance its row animations. | The Game results dialog contains four rows.                                            |
| Inspect the dialog.                                            | The winning score and Rookie rating increase remain visible; no Coins text is visible. |

## Cleanup and isolation

Closing the context disposes the fixture scene. This test makes no account or
wallet changes and does not claim to validate server settlement.

## Implementation and coverage

Implemented in [skadi-zen.spec.ts](../tests/skadi-zen.spec.ts),
`ZEN-004: final standings show scores and rating without coin gains or losses`.

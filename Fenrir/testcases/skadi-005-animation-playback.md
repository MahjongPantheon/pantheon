# SKADI-005: Controls and turn indicators follow rapid bot animations without replay or hover drift

## Purpose

Verify that instant bot responses play in order, controls wait for the presented state, and a discarded tile cannot keep its hand hover behavior.

## Scope

Skadi's real canvas picking, Redux ingress, ordered presentation, hand/discard animations, turn indicators, and React controls. The fixture transport simulates a fast server and duplicate snapshots.

## Preconditions

- Skadi's Vite server and Fenrir run with SKADI_URL configured.
- A fresh browser context opens the initial scene at 960 by 720 and device scale 1.
- Production builds skip the development harness.

## Test data

| Input                | Value                                                 |
| -------------------- | ----------------------------------------------------- |
| Selected closed tile | Physical ID 4                                         |
| Bot discards         | 20, 60, 96                                            |
| Human's next draw    | 24                                                    |
| Incoming hand        | Unsorted fixture; rendered closed hand must be sorted |

## Steps and expected results

| Step | Action                                                        | Expected result                                                                                                                                                                                                              |
| ---- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Enable fast bot replies and click the actual face of tile 4   | One discard command is recorded; fixture responses immediately advance the authoritative state to the human's next draw.                                                                                                     |
| 2    | Observe the first bot's actual turn indicator during playback | Presentation remains busy; hand picking and the HTML discard button are disabled; game action controls are absent despite authoritative canDiscard being true.                                                               |
| 3    | Await scene idle                                              | Presented turns follow 0, 1, 2, 3, 0. The human indicator and controls become available after the final update.                                                                                                              |
| 4    | Inspect the table                                             | The closed hand is sorted, draw 24 is separate, and exactly four public discards are visible. Every river arrival plays once; the human hand departure plays once. River tiles have no pointer handlers or elevation offset. |
| 5    | Move the real pointer over discarded tile 4                   | Its root and mesh positions stay unchanged. No console, page, or game-socket errors occur.                                                                                                                                   |

## Cleanup and isolation

The fixture creates no accounts or server data. Each browser context owns its scene and store. Failure reports attach scene diagnostics and an image.

## Implementation and coverage

- Status: Implemented.
- Implementation: [skadi-scene.spec.ts](../tests/skadi-scene.spec.ts), `SKADI-005: Controls and turn indicators follow rapid bot animations without replay or hover drift`.
- Coverage limits: Fixed four-player sequence, no declarations, and one viewport. SKADI-001 separately exercises real Njord gameplay and reload.
- Proposed improvements: Meld/declaration playback and reconnects during pending animations.

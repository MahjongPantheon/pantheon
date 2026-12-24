# SKADI-026: Opponent's meld enters only after the character announcement

## Purpose

Verify cut-in ordering and the opacity/left-to-right entry of every meld form.

## Scope and preconditions

Skadi development scene harness in Chromium. Development containers and Fenrir dependencies are ready; no account or real game socket is required.

## Test data

The after-discard fixture supplies chi, pon, daiminkan, ankan and shominkan across the three opponent seats. Added kan first creates an ordinary pon.

## Steps and expected results

| Action                          | Expected result                                                                                                 |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Receive an opponent declaration | The correct portrait appears. Hand, river and existing meld meshes remain unchanged while it plays.             |
| Finish the announcement         | The new meld tiles enter from the caller's left with intermediate opacity.                                      |
| Observe the entry frames        | No cut-in remains visible; presentation stays busy and the tiles move toward their rightward resting positions. |
| Wait for idle                   | Every physical tile belongs to the expected meld and no queue errors remain.                                    |

## Cleanup and isolation

Each parameterized test owns its browser clock/page and in-memory scene. No persistent data is created.

## Implementation and coverage

Implemented by the five `SKADI-026: opponent <type> cut-in finishes before meld tiles move` cases in [skadi-scene.spec.ts](../tests/skadi-scene.spec.ts). Babylon NullEngine tests additionally verify all seat rotations, queue waiting, direct restored placement and upgrade-only shominkan animation. This fixture does not validate server call legality.

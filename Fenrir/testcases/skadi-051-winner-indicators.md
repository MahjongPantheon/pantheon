# SKADI-051: Review dora and ura indicators on the winner page

## Purpose

Show the opened indicator faces without exposing closed dead-wall tiles.

## Scope and preconditions

Skadi development scene harness and Chromium.

## Test data

Ron wins with one and five opened dora/ura indicators, plus a Tsumo without riichi.

## Steps and expected results

| Action                          | Expected result                                                 |
| ------------------------------- | --------------------------------------------------------------- |
| Open either riichi winner page  | Dora and ura each have exactly five slots, with ura below dora. |
| Inspect indicator faces         | Only opened indicators show values; remaining slots show backs. |
| Open the non-riichi winner page | Five dora slots appear; no ura row appears.                     |

## Cleanup and isolation

The page owns its fixture state; no game socket or persistent data is created.

## Implementation and coverage

Implemented in [skadi-scene.spec.ts](../tests/skadi-scene.spec.ts), SKADI-051.
Njord unit tests cover opened physical indicator IDs at zero, two and four kans,
including a riichi Ron winner whose discarder did not declare riichi.

# SKADI-053: Move the winning hand clear of three discard rows

## Purpose

Keep opened winning tiles from overlapping a full third row of discards.

## Scope and preconditions

Skadi development scene harness and Chromium.

## Test data

A Tsumo with fourteen concealed tiles and eighteen discards in the winner's river.

## Steps and expected results

| Action                                      | Expected result                                                                               |
| ------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Win the round                               | Concealed tiles move toward the border over 200 ms before flipping; open melds stay in place. |
| Inspect the settled table                   | All fourteen tiles are visible, with shadows and a separated drawn tile.                      |
| Compare the hand with the third discard row | A clear gap remains between the two rows.                                                     |
| Wait through the public hand display        | The winner page appears after the opened hand's three-second hold.                            |

## Cleanup and isolation

The page owns its fixture state; no game socket or persistent data is created.

## Implementation and coverage

Implemented in [skadi-scene.spec.ts](../tests/skadi-scene.spec.ts), SKADI-053.
Skadi unit tests verify movement before rotation, the 200 ms movement duration,
clearance at all four seats, shadow removal and restoration, and a gap between
the revealed pair and four stationary daiminkans.

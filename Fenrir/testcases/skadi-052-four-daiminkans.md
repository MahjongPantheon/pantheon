# SKADI-052: Fit four daiminkans on the winner page

## Purpose

Keep the largest physical winning hand visible, including all called tiles and the separated winning tile.

## Scope and preconditions

Skadi development scene harness and Chromium.

## Test data

Ron and Tsumo hands containing four daiminkans and a pair, with five opened dora indicators.
Viewports: 960 × 720 and 640 × 480.

## Steps and expected results

| Action                         | Expected result                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------- |
| Reveal the hand on the table   | All 16 meld tiles and the remaining concealed tiles are visible.                |
| Open the winner page           | All 18 physical tiles fit, including four sideways called tiles.                |
| Inspect the hand bounds        | Tiles remain inside the canvas and to the left of the character.                |
| Inspect the winning tile       | It follows the concealed tiles and precedes all melds, with gaps on both sides. |
| Resize to the compact viewport | The complete hand remains visible.                                              |

## Cleanup and isolation

The page owns its fixture state; no game socket or persistent data is created.

## Implementation and coverage

Implemented in [skadi-scene.spec.ts](../tests/skadi-scene.spec.ts), SKADI-052.
Skadi unit tests also check that four daiminkans and a revealed pair fit inside
the table and do not overlap at all four seats.

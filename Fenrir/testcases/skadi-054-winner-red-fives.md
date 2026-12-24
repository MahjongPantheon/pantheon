# SKADI-054: Show red fives on winner pages

## Purpose

Keep physical red-five identities visible alongside the authoritative Aka dora count.

## Scope and preconditions

Skadi development scene harness and Chromium.

## Test data

Ron and Tsumo with red 5 man (19) in the concealed hand, red 5 pin (55) as the
winning tile, and red 5 sou (91) in a closed kan. A normal 5 man (17) remains for comparison.
The scoring fixture has three han of Aka dora.

## Steps and expected results

| Action                             | Expected result                                                                            |
| ---------------------------------- | ------------------------------------------------------------------------------------------ |
| Open the hand on the table         | The closed kan's red five is face up between its two tile backs.                           |
| Review either winner page          | All three red-five faces have red markings, including black parts of the ordinary artwork. |
| Inspect the separated winning tile | Physical ID 55 follows the concealed tiles and precedes the closed kan.                    |
| Compare the ordinary five          | Its original markings remain unchanged.                                                    |
| Read the yaku list                 | Aka dora is shown as 3 han.                                                                |

## Cleanup and isolation

The page owns its fixture state; no game socket or persistent data is created.

## Implementation and coverage

Implemented in [skadi-scene.spec.ts](../tests/skadi-scene.spec.ts), SKADI-054.
The check reads the actual loaded face pixels, checks the #a83232 tint on both
table materials and winner artwork, and captures both winner pages.
Njord tests cover physical IDs, red winning tiles on Ron/Tsumo/Chankan, normal
winning tiles, and disabled red-five rules. Skadi tests cover ankan display order
and preservation of physical IDs in winner hands.

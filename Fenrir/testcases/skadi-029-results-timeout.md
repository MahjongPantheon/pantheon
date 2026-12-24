# SKADI-029: Unconfirmed round results advance after presentation

## Purpose

Verify that a round cannot stall on an unattended results dialog.

## Scope and preconditions

Njord, Skadi, Redis and Chromium through `Skadi/tests/multiplayer.sh`, using four authenticated fixture players and production timing defaults.

## Test data

Arranged tsumo deal, seed `timer-results-2026`, staggered yaku fades followed by a five-second winner countdown, 1.3-second payment hold/animation, and five-second payment confirmation. The fixed server watchdog allows twice that full sequence. Every attempt has a unique lobby and players.

## Steps and expected results

| Action                   | Expected result                                                                                                                                                             |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Declare tsumo            | Unconfirmed authoritative results arrive with an 11.3-second sequence clock plus the winner's yaku reveal time.                                                             |
| Leave Continue untouched | The confirmation button becomes available and no manual confirmation is sent.                                                                                               |
| Wait for the deadline    | Clients confirm after the winner page and animated payment page finish; the server watchdog covers missing clients. A new deal closes the dialog and refills every reserve. |

## Cleanup and isolation

Browser contexts and the explicit fixture owner are closed; the script removes the test's Redis namespace and listener.

## Implementation and coverage

Implemented in [skadi-multiplayer.spec.ts](../tests/skadi-multiplayer.spec.ts), `SKADI-029: results count down after presentation and continue with the server watchdog as fallback`. SKADI-044 checks that the clock starts after the winning-hand reveal.

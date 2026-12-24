# SKADI-028: Offline player's turn expires without replenishing time on reconnect

## Purpose

Verify that Njord owns decision expiry even when the acting browser cannot send commands.

## Scope and preconditions

Njord, Skadi, Redis and Chromium through `Skadi/tests/multiplayer.sh`; four authenticated fixture players in a unique lobby. The fixture uses production connection handlers and normal timing defaults.

## Test data

Seed `timer-offline-2026`, 5-second turns, 20-second reserve, five-second confirmation per results page. Player IDs and lobby are generated per attempt.

## Steps and expected results

| Action                           | Expected result                                                                 |
| -------------------------------- | ------------------------------------------------------------------------------- |
| Join the table                   | Dealer receives a 5+20 clock, a fixed 50-second watchdog and a measured RTT.    |
| Put the dealer's browser offline | Local connection state becomes disconnected.                                    |
| Wait for the server deadline     | Another client observes the drawn tile in the dealer's river.                   |
| Reconnect the dealer             | Current snapshot shows zero reserve and no resurrection of the expired request. |

## Cleanup and isolation

Browser contexts close and the fixture's `/close` endpoint explicitly stops the session. The script removes its unique Redis namespace and listener.

## Implementation and coverage

Implemented in [skadi-multiplayer.spec.ts](../tests/skadi-multiplayer.spec.ts), `SKADI-028: Njord discards on timeout while a client is offline and reconnect preserves the spent reserve`. Does not simulate a worker crash or durable replay.

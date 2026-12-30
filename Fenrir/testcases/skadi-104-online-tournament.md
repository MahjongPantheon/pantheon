# SKADI-104: Online tournament seating and readiness

## Purpose

Verify the real Forseti → Mimir → Njord → Skadi flow for an online tournament,
including reusable bot-player identities and the Ready barrier.

## Preconditions

Development containers and migrated Frey/Mimir databases. Run
`./run e2e dev online-tournament.spec.ts --project=chromium-isolated --no-deps --workers=1 --retries=0`.

## Steps and expected results

| Action                                                                                  | Expected result                                                                                                                                                                                                                                      |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create an Online tournament in Forseti and register two human participants.             | Pantheon settings are used and the saved event has Manage players and Manage games.                                                                                                                                                                  |
| Fill empty seats with bot players and reload Manage players.                            | Four registrations persist, two replaced by smart bots.                                                                                                                                                                                              |
| Enter the event through Skadi Event lobbies.                                            | Ready replaces Join match and is disabled before seating.                                                                                                                                                                                            |
| Inspect the tournament lobby action column.                                             | Ready uses a checkmark icon in a 72px square below View. Ready-check seconds appear inside its bottom-right corner; there is no separate ready-check line.                                                                                           |
| Generate the first random seating.                                                      | Swiss is initially disabled; Ready becomes enabled and the player's four-seat table appears, with two bot seats.                                                                                                                                     |
| Confirm and withdraw Ready before and during the ready check, then confirm both humans. | Withdrawal clears only the authenticated human’s flag while startup remains blocked. View is disabled during the check. Once both humans confirm, the live game starts without an additional greeting. Two game-local bots use the registered seats. |
| Review Manage games before seating and after the game starts.                           | The unfinished-session count changes from zero to one; the compact row shows the four players, East 1 and honba zero. It has no manual game-editing actions.                                                                                         |

## Complementary coverage

Mimir tests cover stale confirmations, the three-minute deadline, absent and
unready replacements, frozen replacement penalties, single-dispatcher leasing,
private table projection, and updating planned sessions on completion. Njord tests
cover multi-table reservations and disconnection after the last browser tab,
including automatic play continuing after reconnection. Existing ordinary
tournament tests cover positive replacement identities and seating reset.

## Cleanup

Contexts close. The uniquely named TEST event and its accounts remain in the
development database, consistent with other account-backed scenarios.

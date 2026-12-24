# SKADI-031: Registered Pantheon events connect Skadi play with Mimir history

## Purpose

Verify organizer setup, registered-player lobby visibility, server eligibility checks and completed game recording.

## Scope and preconditions

Development stack, migrated Mimir database, account fixture setup and the isolated Njord Redis fixture. Run `./Skadi/tests/multiplayer.sh -g SKADI-031`. Real Forseti, Skadi, Frey and Mimir services are used.

## Test data

Five fresh ordinary accounts, a unique online Pantheon event, four registered players and one outsider. Seeded complete games use the real Njord engine and the production recording queue.

## Steps and expected results

| Action                                                                    | Expected result                                                                                                       |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Create online event in Forseti, select Pantheon and register four players | Event is saved with the selected platform and registrations.                                                          |
| Log in to Skadi as a registered player                                    | Event appears in the lobby selector and selecting it joins its server lobby.                                          |
| View Skadi as the outsider and attempt a forged event join                | Event is absent and server denies access.                                                                             |
| Switch back to the common lobby                                           | AI practice controls return.                                                                                          |
| Complete a seeded event session using the development driver              | Mimir returns four final results and every round; the participant can retrieve deals and reactions from full history. |
| Complete an equivalent common-lobby session                               | No recording occurs and the event still contains exactly one session.                                                 |

## Cleanup and isolation

Browser contexts close and the fixture's Redis namespace is cleared. Fresh test accounts and the uniquely named event/session remain in development databases, following other account-backed scenarios.

## Implementation and coverage

Implemented in `skadi-multiplayer.spec.ts`. Setup and lobby selection use normal browser controls. Full-session play is accelerated by a development-only engine driver; this does not claim four-browser playback of a complete session. SKADI-011 covers normal multiplayer table startup in a registered event. Unit tests cover duplicate imports, worker replacement after a failed import, and common-lobby exclusion.

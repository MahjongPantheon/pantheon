# SKADI-011: Four registered event players receive a playable multiplayer table

## Purpose

Verify normal Skadi login, event lobby selection, matchmaking and the rendered starting table through real services.

## Scope and preconditions

Development stack with migrated Mimir and the account fixture setup. Run `./run task Fenrir run skadi-live-multiplayer.spec.ts --project=chromium-isolated --no-deps --workers=1 --retries=0`.

## Test data

Four fresh ordinary accounts and a unique online Pantheon event configured with Tenhou rules. The organizer registers all four players through Forseti.

## Steps and expected results

| Action                                            | Expected result                                                                                                                               |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Configure the event and registrations in Forseti  | Pantheon is available to an ordinary organizer and registrations persist.                                                                     |
| Log each player into Skadi and open Event lobbies | The registered event appears in the list.                                                                                                     |
| Choose the event and join matchmaking             | All four clients receive the same match and render their own concealed hand.                                                                  |
| Inspect the rendered starting table               | Player seats agree, each visible hand matches its player projection, all four scores are 25,000, and a local tile projects inside the canvas. |

## Cleanup and isolation

Browser contexts close. Accounts and the event remain in development databases. The normal server continues the started session under its authoritative timers after the clients disconnect.

## Implementation and coverage

Implemented in `skadi-live-multiplayer.spec.ts`. Uses normal organizer/player controls and reads actual canvas meshes and painted score textures. Full-session recording is covered separately by SKADI-031.

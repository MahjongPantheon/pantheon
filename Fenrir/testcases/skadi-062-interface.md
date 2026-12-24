# SKADI-062: Players navigate menus and games on one persistent canvas

## Purpose

Verify menu navigation, account controls, orientation gating and reuse of the same canvas and WebGL context through gameplay and return to menus.

## Scope

Skadi application, Frey account/character APIs and Njord common-lobby practice entry. Client abort is injected only to exercise menu return; server session completion is covered separately.

## Preconditions

- Development stack and Fenrir are available.
- One ordinary account is created independently through the account fixture helper.
- The browser starts unauthenticated, at 1100 by 800 pixels.

## Test data

| Input              | Value                                  |
| ------------------ | -------------------------------------- |
| Chat draft         | `An unsent café message`               |
| Selected character | `female2`                              |
| Small landscape    | 844 by 390                             |
| Portrait           | 390 by 640; 390 by 844 during gameplay |

## Steps and expected results

| Step | Action                                                                   | Expected result                                                                                                                                                                                                        |
| ---- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Log in and open Common lobby                                             | Home opens; account-row geometry is preserved in the lobby                                                                                                                                                             |
| 2    | Type a draft, browse characters, select female2 and go back              | Only owned characters appear; the list starts 16px below Back, without a title, ownership badge, filter switch, coins or RP. Gems align right. Selection and portrait update; the draft survives navigation            |
| 3    | Start and cancel matchmaking                                             | Join match changes to Cancel and back                                                                                                                                                                                  |
| 4    | Check event access and open Silver lucky ticket                          | Event lobbies is disabled without registrations; the ticket dialog opens and Escape returns home                                                                                                                       |
| 5    | Rotate into portrait, then small landscape                               | Only the rotation prompt is shown in portrait; normal controls return in landscape                                                                                                                                     |
| 6    | Start practice, rotate to portrait and back, then trigger focus recovery | The fitted game and rotation prompt use the original canvas/context; game accessibility controls are hidden while blocked; a fresh server snapshot advances the presentation epoch while preserving the canvas/context |
| 7    | Inject a client abort, return home and reopen chat                       | Game controls are disposed, menu pointer input and typing work, and the original canvas/context are still present                                                                                                      |

## Cleanup and isolation

The page closes its socket normally. One unique fixture account and its saved character selection are retained. The practice session uses the normal abandonment cleanup; this test does not claim server completion or settlement.

## Implementation and coverage

- Implemented in [skadi-interface.spec.ts](../tests/skadi-interface.spec.ts), `SKADI-062: Babylon menu, lobby, persistent account row and character selection`.
- Asserts exactly one attached canvas, unchanged canvas identity, unchanged live WebGL context and correct geometry across view changes.
- Skadi GameHost unit tests cover reconnect scene replacement and late readiness after leaving a match, while preserving engine ownership.

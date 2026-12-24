# ZEN-003: Zen menus omit ticket, shop and currency controls

## Purpose and scope

Verify a signed-in player's Zen interface hides currency and commerce controls
while ordinary navigation remains available. Uses Skadi, Forseti login, Frey and
Mimir through their running development services.

## Preconditions and test data

The development stack is running. The test creates one ordinary account with a
unique email and enables Zen in a fresh browser context before opening Skadi.

## Steps and expected results

| Action                                | Expected result                                                                              |
| ------------------------------------- | -------------------------------------------------------------------------------------------- |
| Sign in with Zen enabled.             | Home opens without Shop, silver/gold tickets, coins, refill or crystal controls.             |
| Open the common lobby.                | Lobby navigation works and the same controls remain absent.                                  |
| Open the gaming profile, then return. | Profile and Back work without exposing commerce or currency controls.                        |
| Inspect requests.                     | Character collection loading and purchase, draw, refill and outfit-spending RPCs are absent. |

## Cleanup and isolation

The browser context closes after the test. Its unique ordinary account remains in
the development database; no purchase, draw or refill is performed.

## Implementation and coverage

Implemented in [skadi-zen.spec.ts](../tests/skadi-zen.spec.ts),
`ZEN-003: signed-in Zen menus hide currencies, tickets and shop while navigation stays available`.
MenuModel unit tests additionally check blocked direct/restored navigation,
transaction guards, deferred receipts and the absence of refill polling. ZEN-001
checks the controls return after disabling Zen and reloading.

# SKADI-030: Player reviews final standings and returns to the lobby

## Purpose

Verify completed sessions reveal standings in order, show rating/coin changes and retain an explicit return action.

## Scope and preconditions

Skadi development scene harness and Chromium, with the development stack and Fenrir ready.

## Test data

Four fixture players finish with 42,000, 28,000, 18,000 and 12,000 points.
The AI fixture has zero rating and coin deltas for all participants. The four-human
fixture has rating changes +30, -10, -2.875 and -10, and coin changes +1,350,
+150, -350 and -650.

## Steps and expected results

| Action                                             | Expected result                                                                                                                                         |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finish the session                                 | Game results fades in over 200 ms; player rows fade in one at a time over 500 ms each, in finishing order.                                              |
| Sample every 500 ms                                | The current row is partially visible, earlier rows are opaque and later rows remain transparent. Repeated completion updates do not restart the reveal. |
| Review AI standings                                | All players show zero rating and coin changes.                                                                                                          |
| Review human standings at normal and compact sizes | Settled gains/losses, decimal rating changes and grouped coin amounts remain readable, with reviewed screenshots.                                       |
| Wait 30 seconds                                    | Results remain visible; no automatic navigation occurs.                                                                                                 |
| Press Return to lobby                              | Game scene is disposed, the persistent canvas is hidden in this fixture, and Play with AI appears.                                                      |

## Cleanup and isolation

Each test owns its page. No game socket or persistent session is created.

## Implementation and coverage

Implemented in [skadi-scene.spec.ts](../tests/skadi-scene.spec.ts), SKADI-030. Unit tests verify ties use initial seat order, obsolete match updates are ignored, aborted matches return directly, coin-floor deltas use actual balances, missing settlement data yields zero, and AI sessions ignore settlement deltas.

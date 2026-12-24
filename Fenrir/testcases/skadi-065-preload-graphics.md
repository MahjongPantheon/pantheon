# SKADI-065: Resources load on demand without blocking interface navigation

## Purpose and scope

Skadi keeps the initial application shell and table startup behind their loading
screens, while ordinary interface navigation stays visible and interactive.
All standard/bond character avatars and the bot avatar preload before login unless
Zen mode is enabled. Full-size portraits and other artwork load when first needed
and remain cached for later visits. The checks
exercise Skadi, Forseti's embedded login, Frey accounts and Njord practice games.

## Preconditions and test data

Run against the development stack using
`./run task Fenrir run skadi-assets.spec.ts --project=chromium --workers=1 --retries=0`.
Each account-backed test creates its own ordinary account with a unique email.
Browser contexts start with independent caches and preferences. Network routes
hold selected image responses so cached/fast downloads cannot hide regressions.

## Steps and expected results

| Action                                                      | Expected result                                                                                                                                        |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Hold a bond avatar during initial startup.                  | Login remains hidden until all 37 character avatars, the café, logo and font are ready. Full-size portraits, game models and audio are not requested.  |
| Release the café and log in.                                | The login form opens and the main interface becomes available.                                                                                         |
| Open the character selector and hold an unvisited portrait. | The selector stays interactive with a local portrait loading indicator. Revisiting a loaded portrait reuses its image.                                 |
| Hold shop stick previews and open the shop.                 | The shop opens immediately, its tabs work, and Back returns home without a full-screen loading overlay.                                                |
| Hold a tile face while opening the gaming profile.          | The profile opens, its tabs and Back remain usable, and there is no full-screen loading overlay.                                                       |
| Release the delayed artwork after returning home.           | The current page stays visible; late image completion does not reopen a loader or replace navigation.                                                  |
| Start an AI practice game.                                  | Table loading prepares the concrete game assets before showing the table, including selected surface/back, required models, effects, voices and music. |
| Repeat in Zen mode.                                         | Avatars, full-size character artwork, custom stick models and music are not requested; declaration voices use Male1.                                   |
| Abort optional shell artwork on a fresh startup.            | Login still opens instead of remaining trapped behind loading.                                                                                         |

## Cleanup and isolation

Routes are released in `finally` and each browser context closes after its test.
Created ordinary accounts remain in the development database. The tests do not
share account or browser state. Practice sessions expire after disconnection.

## Implementation and coverage

Implemented in [skadi-assets.spec.ts](../tests/skadi-assets.spec.ts), including
`SKADI-065: interface navigation stays interactive while page artwork loads`.
Unit tests cover decoded-image reuse, failed-image retry, model validation and
embedded resource reuse.

[skadi-bootstrap-loading.spec.ts](../tests/skadi-bootstrap-loading.spec.ts) checks
the HTML-to-canvas handoff, optional artwork failure, progress-bar insets, ten-second
background motion and half-second crossfades. The HTML spinner persists until a
real GUI frame is painted. [skadi-replay-layout.spec.ts](../tests/skadi-replay-layout.spec.ts)
checks the uninterrupted replay download/table loading screen. Broadcast and
replay scenes retain the same table resource preparation and progress bar.

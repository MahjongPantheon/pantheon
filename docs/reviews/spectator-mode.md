# Delayed spectator mode

## Accepted behavior

- Spectators must sign in, but need not be registered for the event. Their identities and presence are not broadcast to players.
- Only four-human-seat tables are watchable. Four benchmark accounts work as ordinary seats; one-human/three-AI practice games are excluded.
- Event lobbies configure 0–900 seconds in Forseti, default 300. Common lobby always uses 300 seconds. Delay is captured when the first round starts and never changes for that session.
- Each lobby lists only its own broadcasts. A broadcast remains listed through its delayed ending, without revealing that the real game has already finished.
- Joining before the delayed start shows a countdown. Joining later restores a released snapshot, then applies numbered updates in order.
- The selected player's hand is visible initially, matching replay behavior. The hand toggle reveals/hides the other three hands. View selection and exit remain available; no gameplay, seeking, wall, or pause controls are provided.
- Existing spectators receive delayed final standings and a return-to-lobby button. New visits after the delayed ending show “Game already ended” and an exit button.
- Watchers advance winner and payment pages manually. Later messages buffer locally until payments are closed; players and the server keep running. A reconnect preserves open results and already buffered messages, then uses a newer released checkpoint if necessary. Reloading starts a fresh join at the current released position.
- Public replays, including full walls, are published at final settlement. The live feed retains its configured delay through the final result. Anyone with a replay link may see the outcome earlier.

## Implementation assumptions

- The delay starts at the first deal, rather than match allocation or the start of every round.
- Sessions allocated by the updated Njord worker produce broadcasts. Existing sessions are not backfilled during an upgrade.
- Shared URLs are `/watch/<match UUID>?lobby=<event ID>`; lobby 0 means the common lobby. The query is a return destination, never an authorization input.
- A signed-in player can watch while another socket is playing, including their own table. The server-enforced delay applies equally to everyone.
- Watch-list refreshes are periodic. There is no spectator chat, presence count, account identity list, or table search in this version.
- Redis retains the delay window plus a short checkpoint margin, followed by one hour of expiry after the last write. A completed URL remains an ended URL after the runtime data expires.
- A socket/server reconnect reconstructs the released position from Redis. This feature does not restore a crashed live game owner; that is an existing Njord limitation. Lost-owner broadcasts must drain available history and show an interruption rather than invent further play.
- Zero delay is an explicit organizer choice. With zero delay, all four hands become available as events occur.
- Updates represent the table after each serialized live-owner flush. Player-specific decision offers stay private; checkpoint and delta sequence numbers preserve broadcast order.

## Morning review

- Confirm the placement of the “Ongoing games” and “Copy watch link” controls on desktop and small landscape screens.
- Decide whether a future version needs a spectator-disable switch or restrictions on players watching their own tables.
- Consider separate spectator throughput metrics and broadcast load benchmarks after observing actual demand.

## Manual check

Start four ordinary benchmark accounts in a four-player table, open Common lobby → Ongoing games using another signed-in account, and select Watch. Common-lobby broadcasts start five minutes after the first deal. For shorter checks, use an event lobby with its spectator delay set to zero or a few seconds. AI practice games do not appear.

The isolated multiplayer fixture supports a short spectator delay for automated tests without changing the common-lobby production default.

## Validation

- Ran `./run proto-gen`, applied `./run task Mimir migrate` to the workspace development database, and verified that the schema snapshot adds only the delay column and range constraint semantically.
- Passed broad `./run lint` and final affected-service lint/type/format checks.
- Passed production builds for Njord, Skadi and Forseti; Mimir's full test command also builds and smoke-tests its production API/cron bundles.
- Passed owning suites: Mimir 1,061 tests (12 existing skips), Njord 411, Forseti 356, Skadi 407. Focused follow-up tests also cover authoritative final scores, delayed boundary joins and return navigation without player-session resumption.
- Chromium with real Redis: SKADI-075 covers countdown, delayed hands, view changes, reload, missing wall/gameplay controls and delayed cancellation. SKADI-076 covers the final delay, standings and the correct lobby return URL. SKADI-077 covers sign-in redirect, an unregistered viewer's scoped lobby list, real browser clipboard fallback and Watch navigation.
- Existing replay and event flows SKADI-066 and SKADI-031 pass. Inspected rendered table, list and result screenshots. Playwright replaces `Fenrir/test-results/` on subsequent runs; rerun the corresponding cases to regenerate these artifacts.
- Passed the real-service practice flow with `./run e2e dev skadi-ai.spec.ts --grep SKADI-001 --project=chromium --workers=1 --retries=0`, including login, matchmaking, a scored round, the next deal and reconnect. A first attempt encountered a stale Vite resource-module identity in the legacy test helper; restarting the Skadi development watcher cleared it, and the fresh run passed without test or gameplay changes.
- Translation comparison confirms three added messages per language and no changed or removed existing translations. Russian translations were added; other locales use the existing untranslated-message fallback.

An intermediate run had an unrelated Mimir XML-parser timeout while browser and unit checks competed for resources; the complete suite passed on its own. Browser runs interrupted by development source reloads were rerun with stable sources and passed.

Other deployments need the Mimir migration before serving the updated API/worker. Existing live-owner crash recovery remains outside this change.

## Viewer polish follow-up

- Replay loading and broadcast waiting share a centered message block and a top-right exit icon. Countdown updates change only the subtitle.
- Missing riichi positions are normalized after JSON transport, and Njord converts declaration positions to replay's zero-based discard indices. Read-only hands stay undimmed even after riichi.
- Round results remain open until the watcher advances every winner and the payments page. This adds local viewing delay without changing the lobby's server-enforced minimum delay.
- The table center keeps the ending round and scores until results close. Clicking it compares opponents' scores with the viewed player's score for five seconds; a second click cancels the comparison. Positive differences mean the opponent is ahead; the viewed player's difference is zero.
- Simultaneous declarations lower the viewed player's portrait; single declarations keep their existing layout.
- Menu back controls use left chevrons at the same position. Menu settings occupy the rightmost slot; replay/watch settings retain space for exit.

No further product decisions were needed for this follow-up.

Follow-up validation passed the full Skadi suite (414 tests), the full Njord suite
(412 tests), repository-wide container lint, affected-service lint including
Fenrir, and production builds for Skadi and Njord. An initial legacy Njord test
failed with an invalid tile count; it passed in isolation on both the original
and current code, and the complete Njord rerun passed without engine changes.

Browser checks passed for delayed waiting/reload/cancellation, final lobby return,
lobby sharing, manual watcher results buffering, actual riichi tile rotation and
undimmed hands, centered replay loading, score toggling from every replay viewpoint,
simultaneous ron placement, menu navigation, settings, declaration audio, and the
existing multiple-ron payment/timeout sequence. Rendered screenshots were inspected.
A larger browser batch stopped before completing its results cases; the relevant
multiple-ron case passed separately. The scaled-menu assertion now allows Babylon's
independent two-pixel edge rounding, and the complete navigation rerun passed.

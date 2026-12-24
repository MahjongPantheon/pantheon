# Online tournaments

The optional game controls require `VITE_ENABLE_PANTHEON_ADDON=true`; see the
[public rollout guide](../technical/optional-online-addon.md).

Implementation assumptions for review (30 November 2026):

- Online tournaments use Pantheon games, ordinary event registrations and existing
  random/interval/Swiss seating. The first session uses random seating. They are
  four-player events; predefined seating and sanma are outside this event type.
- Players can press Ready after seating is published. Start in Manage games opens
  a three-minute readiness window. All tables start together when every human is
  ready and present, or when the deadline replaces missing players with smart bots.
- Bot replacement uses `replacement_id = -2`; `-1` retains its existing meaning
  of clearing a replacement. Replacements persist until an administrator clears
  them. A returning replaced player waits until the next session.
- Replacement changes made during a running game apply to the next game. Each started game saves its own
  replacement snapshot so later changes cannot alter its penalties on import.
- Manage players offers reusable, non-login bot-player accounts to fill the roster
  to a multiple of four. These are seating/score placeholders. Their game-local
  automated participants do not authenticate or open player sockets.
- A human disconnected continuously for three minutes remains on automatic
  draw-and-discard until that game ends, including after reconnecting. This does
  not itself mark them replaced or apply a missed-game penalty; administrators
  receive a notification and decide whether to replace them for later games.
- Several browser tabs count as one player: disconnect timing begins only after
  the last game connection disappears. Leaving the tournament lobby invalidates
  presence for the readiness check, even if Ready was previously pressed.
- Seating and readiness are durable Mimir state. Njord consumes that state through
  authenticated internal Twirp calls and periodically checks for changes, so a
  transient notification or server restart does not lose the seating announcement.
- Skirnir notifications follow existing subscription settings and TEST-event
  suppression. System messages in Skadi lobby chat identify seating readiness,
  the ready check, session start, and each table's four final scores.
- The tournament coordinator does not add recovery of a game engine after its
  owner process crashes; this is the same limitation as existing online games.

Operational notes:

- Apply Frey's `20261130-tournament-bots` migration and Mimir's
  `Migration20261130000000` migration before using the feature. Both have been
  applied to the development databases. No service ports changed.
- Replacement scoring uses the existing event rules (Pantheon defaults: fixed
  score −15,000 plus replacement uma −15,000). Ordinary tournaments retain
  positive replacement-player IDs and the existing clear operation.
- Live online tournament rounds are recorded by Njord; manual round submission
  through the local-game API is rejected. Completed games update their planned
  session records and retain the replacement snapshot from actual startup.
- Ready confirmations are tied to a seating ID and are cleared when seating is
  reset or regenerated. A player must still be in the lobby when dispatch starts.

Validation:

- Repository-wide container lint, formatting and TypeScript checks, plus Fenrir's
  checks. See `tmp/tournament_lint_complete.log` and
  `tmp/tournament_fenrir_lint.log`.
- Container suites passed: Frey (267 tests), Mimir (1,078 passed, 12 skipped),
  Njord (425), Skadi (484), Forseti (369) and Sigrun (281). Coverage includes
  deadline expiry, stale Ready requests, bot filling, ordinary replacements,
  frozen replacement penalties, planned-session import, dispatcher leases,
  completion retries, bot-seat takeover prevention and multi-tab disconnects.
- SKADI-104 passes against the development stack: create an online tournament,
  register one human, fill three bot seats, generate random seating, confirm
  Ready, start in Forseti, and render the live game in Skadi. Browser screenshots
  are in `Fenrir/test-results/online-tournament-*/`. The test case is described in
  [SKADI-104](../../Fenrir/testcases/skadi-104-online-tournament.md).
- Timeout behavior uses controlled clocks in tests; this browser scenario does
  not wait through the three-minute deadlines. Skirnir calls are covered with
  service mocks; TEST events intentionally do not send live Telegram messages.
- The protocol linter reports 109 pre-existing violations. Comparison with the
  committed protocol files found no additional violations from this change.
- One run hit the unchanged randomized shominkan test's rinshan-tile assertion;
  the final rerun passed all 425 Njord tests.

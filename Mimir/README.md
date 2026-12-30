## Mimir: game storage

![Mimir](www/mimirhires.png?raw=true 'Mimir')

**Mimir** is a backend for [Tyr](https://github.com/MahjongPantheon/pantheon/tree/master/Tyr) (mobile assistant),
[Forseti](https://github.com/MahjongPantheon/pantheon/tree/master/Forseti) (user profile and administration service), and
[Sigrun](https://github.com/MahjongPantheon/pantheon/tree/master/Sigrun) (rating tables and visualizations).
Mimir provides storage of game information for japanese (riichi) mahjong sessions.

### Features

We needed a simple but stateful API for gaming assistance in aspects like:

- Storing game log for an offline game.
- Automated scoring and game log sanity checking (for offline games).
- Fetching game logs from online mahjong services.
- Keeping players' gameplay history and make some interesting statistics for their games.
- Automating creating and performing of online and offline tournaments.
- And many more...

### Developer information

We accept any help with developing, testing and improving our system, so please feel free to create issues or send
pull requests for missing functionality.

Run `./run test Mimir` from the repository root to seed the test database and run the tests with
combined coverage from Vitest and the separate Twirp test server. The server captures its executed sources and flushes its V8 coverage
before teardown. Both processes use Vitest's V8-to-Istanbul AST converter and source maps;
nyc merges their source coverage. Generated tsx module helpers are excluded, and
function/branch locations are aligned by their original source nodes so the same code
is counted once across the two transforms.
The combined console summary, `coverage/index.html`, `coverage/lcov.info`, and
`coverage/coverage-final.json` include both processes. The separate reports remain in
`coverage/vitest` and `coverage/server` for inspection. Coverage is cleared before each run,
and failed tests still return a failing exit status after report generation.

The combined report must reach at least 85% for lines, statements, functions, and
branches. Coverage tooling regression tests run before the suite and verify that
source alignment preserves counters and rejects ambiguous mappings.

The `test_verbose` and `test_noserver` targets retain their existing debugging behavior without
generating the combined report. The coverage target starts and stops its own test server.

The normal test target also builds the production server and runs it from an isolated
directory against the seeded test database. This checks that the deployed API can
read an event and the compiled cron worker can initialize without TypeScript sources
or runtime reflection tooling. Deploy `server.js`, `cron.js`, `worker.js` and `metadata.json`;
the latter contains the ORM metadata generated from the source entities during the build.
Register new entities in `src/orm.config.ts` so they are included in the bundle and its metadata.

### Annual reports

`GetAnnualGameReport` is restricted to authenticated superadmins. It aggregates
one to ten UTC years in a single PostgreSQL snapshot, using completed event
sessions for game and round totals. Events use their saved start or first started
session, with a separate count of undated events. Common-lobby, friendly and
practice session counts are separate because their complete round facts are not
retained in these tables. Forseti's `/annual-report` page combines this response
with Frey's current account statistics. No schema migration is required.

### Friendly match history

Apply `Migration20261226000000` before enabling friendly matches. The internal
`RecordFriendlySession` RPC stores an idempotent result and per-player history
with the friendly marker, including games with local Eidolon practice seats.
Bot seats contribute to placement order but never create accounts or history rows.
It does not update ratings, ranked statistics or
achievements, and does not call Frey's coin settlement. Registered players see
friendly results in their history; the rating graph and counters retain ranked
sessions only.

### AI practice history

Apply `Migration20261228000000` before deploying practice history. Internal
`RecordPracticeSession` stores completed sessions with one registered player and
three local Eidolons. Profile history marks them as AI practice; rating graphs,
ranked counters, achievements and coin settlements exclude them. Retries reuse
the match ID and reject conflicting results. Guest and recruitment challenge
sessions are excluded. Existing replay files are not retroactively imported.

### Request metrics

Completed RPCs enqueue duration gauges without waiting for Hugin. Each API worker
keeps at most 128 pending metric keys and sends batches of up to 64 through one
HTTP request at a time, scheduled after 100 ms. Repeated pending samples for the
same method replace the earlier value, matching Hugin's last-value gauge storage.
New keys are dropped when the queue is full. Exports run outside the ORM request
context and retain only the destination and metric scalars.

Each export has a one-second deadline covering headers and body consumption.
Acknowledgement bodies are drained without buffering; responses exceeding 16 KiB
are cancelled. Failed batches are discarded without retries. Metrics are best
effort and pending samples may be lost on worker shutdown; telemetry failures
never change the RPC result.

### Referee notes

Apply `Migration20261125000000` before deploying referee notes. Event referees and
administrators can append event-wide notes or link a note to a player currently
registered in the event. Notes retain their author, creation time, and optional
player link after unregistration. They are private to event referees and
administrators and do not change penalties, ratings, or player notifications.
There are no edit or delete endpoints. Notes are limited to 5,000 characters.

### Retry-safe mutations

`DropLastRound` can undo a recently finished club game's results and final round
in one transaction when `cancelResults` is explicitly true. It retains the
existing administrator/referee permissions, three-hour reopening window, and
last-session restriction. Stale scores or any failure leave the result and
round intact. Successful undo restores the saved state before that round,
removes result/history records, and rotates the round token. Ordinary round
cancellation keeps `cancelResults` unset.

`CreateEvent` and `StartGame` require a client-generated `request_id`. Generate it once
per logical submission and reuse it on retries. Keys are scoped to the authenticated
caller and RPC method. A reused key with different parameters is rejected.

`GetSessionOverview` returns the persisted `next_round_token`. Send it as `round_token`
to `AddRound`; every accepted round, including chombo, rotates it. Repeated overview
reads do not rotate the token. Undo, extra-time changes, cancellation, definalization,
and forced completion invalidate outstanding tokens. Clients refresh the overview after successful round
submission or a stale-token conflict. A delayed retry returns its original response,
which may describe an older session state.

PostgreSQL transaction advisory locks serialize requests sharing a key. Operation
receipts in `rpc_operation` commit with business writes and survive undo; they have
no automatic expiration. Deleting receipts removes replay protection for old requests.
The frontend keeps pending keys in session storage across ambiguous failures and
reloads, and clears them after success or a definitive token conflict. Authentication
failures retain the pending key so reauthentication cannot cause duplicate creation.

Apply `Migration20261021000000` before deploying the updated server and clients. It
backfills existing sessions with distinct tokens. Updated clients are required for
these three write RPCs. Event-creation retries resume the initial Frey permission
grant using the saved event ID. Other external notifications retain their existing
failure semantics; database idempotency does not make remote calls transactional.

### Scheduled workers

Supervisor runs the compiled `cron.js` in production and `cron/cron.ts` in development,
a scheduler with no database or Redis connections. The production API and workers
use generated ORM metadata; TypeScript reflection is confined to source tools and builds.
Every minute it starts a cycle of `achievements`, `playerStats`, `metrics`, and
`scoring`, launching one separate Node process at a time with a one-second pause
between workers. Each process initializes its own services, executes
one bounded batch, closes its services, and exits. Business handlers accept a
repository; `cron/runner.ts` owns initialization, transactions, and cleanup.

The scheduler skips a job type while its previous child is still running. A
PostgreSQL transaction advisory lock also excludes workers of the same type
across scheduler processes and containers. Lock identifiers in `cron/jobs.ts`
must remain stable across deployments. Scheduled job types run sequentially within
a scheduler. If a cycle takes longer than a minute, intervening ticks are skipped
rather than queued. A failed job is logged and the cycle continues with the next
type; shutdown cancels pauses.
Advisory locks remain per type across containers.
Results and completed queue entries commit together. Failed batches remain queued
for the next tick; all started operations settle before rollback begins.

Each job type processes at most two rebuilds concurrently by default. Set
`MIMIR_CRON_CONCURRENCY` to a positive integer to tune this per-process limit.
Player statistics batches select up to 300 queue records; achievements and scoring
select up to 20. Duplicate player/event or event rebuilds in the selected batch run
once, while all selected duplicate queue records are removed on successful commit.
Jobs queued after selection remain for a later batch.

Player statistics read only the session/result fields needed for the returned
histories, and fold detached pages of up to 256 rounds across at most 128 session
IDs per query into summaries. Cached statistics writes use the same transaction
without retaining each rebuilt history in the batch's ORM identity map. Per-game
rating and score histories still grow with the number of games because they are
part of the API response.

Each execution has a five-minute deadline, including startup and cleanup. The
scheduler sends SIGTERM at the deadline and SIGKILL after a five-second grace
period, and waits for child closure before permitting another execution. Shutdown
stops scheduling and terminates active children. PostgreSQL releases their locks
when their transactions end or their connections close. Supervisor allows fifteen
seconds for shutdown and terminates the process group as a fallback.

Workers log JSON records with job name, status, processed count, duration,
process CPU milliseconds (user/system), and peak RSS in KiB. CPU and RSS include
process startup and exclude final service cleanup; the scheduler also logs child
exit codes, signals, and timeouts. Missed ticks are skipped, not replayed; queued rebuilds remain in PostgreSQL. Metrics requests have
a thirty-second HTTP timeout. To run one execution manually from Mimir:
`pnpm exec tsx cron/worker.ts achievements` (use the normal environment; this
processes queued jobs in its configured database).

### Legend

**Mimir** is a figure in Norse mythology renowned for his knowledge and wisdom. See wikipedia for details :)

### Development sample data

From the repository root, run `./run seed` for a 12-player club rating (36 sessions),
`./run seed tournament` for a 16-player tournament (16 sessions), or
`./run seed big-event` for a 128-player tournament (256 sessions).
These commands require running development Mimir, Frey, and database containers.
They reject production and test environments and ask you to type `yes` before
changing data. They delete **all data in the configured Mimir database**, recreate
it through migrations, bootstrap the default development administrator in Frey,
and create sample accounts through the real Frey API. Existing Frey player
accounts are preserved; each run creates a new set of accounts with unique emails.
The administrator has email `admin@localhost.localdomain` and password `123456`.

Each event includes registrations, completed sessions with ten rounds each,
hand records, results, and cumulative player history. Every session includes ron,
tsumo, draw, abort, chombo, nagashi, and multiron. Winning hands reuse selected
TestSeeder samples with calculated yaku/dora han and explicit fu components.
A custom development ruleset enables abortive draws, nagashi, and reverse-mangan
chombo payments. SessionState calculates scores, honba, riichi pots, and round
progression; sessions continue until South 4 has ended. Each event includes
compatible 5-, 6-, 8-, 11-, and 13-han combinations, plus single natural yakuman
(kokushi ron and suuankou tsumo). Fu is zero for limit hands and yakuman because
it does not affect their payments. Counted yakuman is enabled for 13-han hands;
natural yakuman uses the API convention of `han = -1`. All player IDs come from
Frey. The administrator receives event administration rights. Statistics and
achievements are populated by the usual cron jobs, as with TestSeeder.
Sample players also use password `123456`; their emails and IDs are recorded
in `/tmp/dump_users.txt` inside the Frey container. The command prints the event URL.

The corresponding `./run task Mimir seed`, `seed-tournament`, and
`seed-bigevent` commands also ask for confirmation, but expect
that `./run bootstrap-admin` has already been run from the root. These commands
are for disposable development databases only. A failed run can leave partial
sample data in Frey; rerun the command to reset Mimir and create fresh samples.

### Mimir v1 import

The Mimir v1 importer targets the fully migrated schema. It generates a fresh
round token for each imported session and keeps the newest registration row per
event/player, including that row's metadata. After importing rounds, it reapplies
the data-only migrations listed in `src/helpers/legacyDataMigrations.ts` and queues
scoring rebuilds for every event to replace integer-rounded average places.
When adding a data migration, update this list or the relevant import conversion;
schema migrations run before the import and cannot transform rows inserted later.

Apply `Migration20261101000000` before importing v1 data. It changes history ratings
and session-result rating deltas to `double precision`, supporting v1 fractional
ratings and preserving the full range of existing integer values. The API already
uses floating-point fields. Fractional values such as `1545.5` are preserved during
import; integer casts would discard that precision. Average places were already
changed to `real` by `Migration20261018000000`.

### Individual yakuhai

Apply `Migration20261024000000` before deploying individual wind and dragon yaku.
It enables IDs 48–58 in existing events that allow legacy Yakuhai. IDs 13–16
remain valid for historical hands. The event ruleset selects separate wind/dragon
names or aggregated Yakuhai ×1–×4 for Tyr entry and new online imports. Existing imported hands are unchanged.

Apply `Migration20261025000000` to keep all existing events in aggregated mode.
Ruleset presets default to separate names (`useAggregatedYakuhai = false`).
Forseti’s Create event page defaults tournaments to aggregated yakuhai and local
or online events to separate names. Admins can change the checkbox manually.
No historical hands are rewritten.

### Tobi ruleset setting

Apply `Migration20261027000000` before deploying the updated server and clients.
It renames the stored `withButtobi` rule to `withTobi`, preserving each event's
setting. The protobuf field keeps number 14; JSON clients must use `withTobi`.
With tobi enabled, riichi requires at least 1,000 points before the round's payments.

### Honba payments

Apply `Migration20261116000000` before deploying the updated server and clients.
`honbaValuePerPlayer` is the amount each opponent pays per honba on tsumo,
normally 100. On ron, the discarder pays all shares: 300 in a four-player game
or 200 in sanma at the default value. Pao tsumo uses the same total liability.
The old protobuf field 39 (`honba_value`) is reserved; the new field is 46.

The migration replaces stored total values with per-player values, dividing by
three in four-player events and by two in sanma. The old incorrect sanma default
of 300 becomes 100 per player. Custom totals that do not divide evenly are
rounded to the nearest point. Explicit zero payments remain zero. Existing
per-player settings and recorded scores are preserved. The v1 importer applies
the same conversion.

### Agariyame and additional rounds

With agariyame (`withLeadingDealerGameOver`) enabled, a dealer who wins or is
tenpai after a draw ends the session when they are the sole score leader after
payments at South 4 (East 4 for tonpuusen). Ties retain the dealer. The same
check applies to every round in an additional wind, using that round's dealer.
Chombo and abortive draws do not trigger this finish.

The goal score applies only when `playAdditionalRounds` is enabled. Otherwise,
a leading final dealer can finish below a stored goal score. With additional
rounds enabled, renchan takes priority over another player reaching the goal:
the session ends at the goal when the dealer rotates, or when the repeating
dealer satisfies agariyame. For example, two tenpai players reaching 31,000
(dealer) and 31,300 retain the dealer. Without anyone reaching the goal, play
ends when the additional wind is completed. Sanma uses South 3/East 3 and an
additional wind of three rounds.

### Registration local IDs

Apply `Migration20261029000000` before deploying the local-ID registration fix.
It enforces one registration per `(event_id, player_id)`. Before adding the unique
constraint, it automatically deletes duplicate registrations, keeping the row with
the highest registration ID for each pair. That row's local ID, replacement,
seating flag, and team name are preserved together. Deleted rows cannot be restored
by rolling the migration down. The cleanup and constraint creation run under a
table lock in the migration transaction.

Local-ID saves now update existing registrations in one transaction, support swaps, and reject unknown players,
duplicate mappings, invalid IDs, and IDs owned by omitted players. They preserve
registration IDs and other registration fields.

Team-name saves also preserve registration identity and all other fields. They
reject unknown or repeated players and existing duplicate registrations. Both
forms refresh registration data after saving, so switching tabs retains the saved
values.

### Late registration

Events with `allowPlayerAppend` off refuse new registrations once they have a
session. It is on for club ratings and off for tournaments and Little Sparrow
events. External online events choose it in Forseti ("Allow late registration",
off by default). Importing a replay registers its missing players only in
in-person events with `allowPlayerAppend`; online events need an event admin to
register them.

### Three-player events

The `sanma` ruleset uses three real players and a local North ghost seat (`-1`)
in stored seating and player overviews. The ghost has no Frey account, never
participates in rounds, and receives no scores, placements, ratings, or statistics.
StartGame accepts three distinct real player IDs and appends the ghost internally.
Session state rotates East/South/West and ends after East 3 for tonpuusen or
South 3 for hanchan, with three hands in an optional additional wind.

Sanma uses tsumo loss scoring. Draw payments and
extra chombo payments are configurable. Shuffled, interval, Swiss, and prescripted tournament
seating use the Rust engine's `tableSize: 3` option. Interval seating retains its
rating/step grouping and fallback for remaining tables; Swiss seating retains its
rating priorities and repeated-opponent limits, with three seats per table.

Seating requires `mahjong-seatings-rs-node` 4.0.0 or later; version 3.0.0 ignores
`tableSize`. The sanma tests cover scoring, dealer rotation, ghost exclusion,
results, a complete session through the Twirp API, and generated seating modes.
The engine and wrapper repositories also contain three-player seating tests.

### Chombo after timeout

Tyr captures the match timer when the outcome menu opens. AddRound accepts that
reading as `outcomeTimerSecondsRemaining`: a positive reading allows score entry
up to 240 seconds past the server's deadline without consuming a timed hand.
At zero, with no reading, or beyond that grace period, the server clock decides.
Extra time and timer restarts remain authoritative on the server. Retries must
keep the same captured reading and round token. No database migration is needed.

`chomboCountsAsHand` is the only timed chombo setting. With it enabled, a chombo
counts as one played hand for both timed ending policies. Under one-more-hand,
the current hand consumes the first allowance and the following hand ends the
session. Under end-after-hand, it ends the session immediately after timeout.
With it disabled, a chombo does not advance either timed ending policy.

Apply `Migration20261031000000` before deploying updated server and clients.
It removes `chomboEndsGame` from stored event rules and enables
`chomboCountsAsHand` when either flag was true. In particular, an old event
with only `chomboEndsGame` enabled now counts chombo in either timed hand.
Unrelated rules and historical rounds are preserved. EMA 2025 and RRC enable
the unified setting; other presets default to false. Protobuf field 38 and its
old name are reserved and cannot be reused.

The `ema2025` preset also enables kiriage mangan; other settings follow EMA.

A chombo submission can contain `loserIds` with one to four distinct session
players. All selected penalties, optional reverse-mangan payments, statistics,
and history belong to one atomic round, consuming one timed hand and one round
token. Undo removes the whole group. Chombo requests and responses use only
`loserIds`; protobuf field 3 and its old name `loser_id` are reserved.
Apply `Migration20261031010000` before deploying the server and updated clients.
It converts historical chombo payloads in saved round/session snapshots and RPC
responses to arrays, preserving existing array entries and removing `loserId`.
Ron outcomes and individual hand records retain their scalar loser field.
Each player's existing chombo payment is applied once. Reciprocal transfers
between players who received chombo cancel out and are omitted from payment details.

Pantheon online events (`PLATFORM_TYPE_PANTHEON`) receive completed sessions from Njord via
`RecordPantheonSession`, authenticated using `X-Internal-Query-Secret`. The import is atomic
and idempotent by event and match ID. It reuses the online ratings/statistics pipeline and
stores raw table history in `pantheon_session_history` (migration 20261122000000).
`GetPantheonEventConfig` validates active registrations for new games.
`GetPantheonSessionHistory` exposes completed history to participants with valid Frey
credentials and internal services. Common-lobby games are never submitted. Njord owns
played point settlements; Mimir applies event rating/uma/oka rules to those scores.
Tournament state includes each table's completion status, derived from its stored
session, so a finished table can leave the lobby view before the other tables end.

When `VITE_ENABLE_PANTHEON_ADDON=true`, a successful tournament mutation makes
Mimir call Njord's internal `UpdatePantheonTournaments` Twirp entrypoint with
`X-Internal-Query-Secret`.
Request middleware observes seating, readiness, registration, event, and session
completion changes during ORM flushes. Dispatch lease renewals and live progress
updates do not trigger callbacks. Delivery runs in the background and never delays
or fails the originating Mimir RPC. An absent Njord produces no Mimir error log.
Retries back off from two seconds to one minute until game consumers are available.
API worker startup also refreshes Njord when Pantheon tournament events exist,
recovering an interrupted delivery.

With the add-on disabled or unset, Mimir makes no Njord requests and schedules
no notification retries, including at startup.

`NJORD_URL_INTERNAL` overrides the callback URL. The default uses
`http://njord.pantheon.local` with a development watcher and
`http://njord.pantheon.internal` in source or image mode.

Tournament readiness withdrawal uses internal `UnsetPantheonTournamentReady`.
It locks the event row in the same transaction that checks the seating phase and
removes the player from `readyPlayers`. Session advancement takes the same lock.
A withdrawal that loses to startup returns the running state without changing
readiness, so Njord can continue delivering the assigned session.

### Common-lobby gaming profiles

`GetGamingRatings`, authenticated self-only `GetGamingProfile`, and internal-only
`RecordGamingSession` use `GamingModel` and four independent tables:
`gaming_player`, `gaming_session`, `gaming_session_player`, `gaming_achievement`.

Authenticated `ClaimGamingAchievement` pays 2,000 coins for an unlocked achievement
belonging to the caller, including achievements earned before rewards were added.
It stores `claimed_at` only after Frey's internal `CreditGamingAchievement` succeeds.
That wallet transaction keeps a unique player/achievement receipt alongside the
coin update, so concurrent claims and retries after a lost response pay once.
Apply the Frey achievement-rewards migration and Mimir's `Migration20261221000000`
before deploying the claim UI. Profile responses include the persisted claim time and stable progression-family
IDs from the common achievement catalogue. Clients can reveal the next locked
target while keeping every earned reward visible, independently of claiming.
Apply `Migration20261129000000` and Frey's `20261129-ratings-to-mimir` migration
before deploying updated Mimir, Njord and Skadi. No ports or event tables change.

Mimir lazily claims each legacy Frey rank/RP snapshot, with no historical stats
or achievement backfill. Per-player and per-session PostgreSQL advisory locks
serialize initialization and completions. One transaction stores RP, counters,
per-game winning hands, placement and achievement unlock times. A fingerprint
rejects conflicting facts for an existing session. Existing legacy Frey receipts
are acknowledged without adding historical stats or applying the rating twice.
After commit Mimir calls Frey's idempotent coin-only settlement; Njord retains and
retries delivery until both services acknowledge. Profile reads lock the player
so rank, lifetime counters and recent history describe the same committed state.

Eligibility is common lobby plus four distinct seats and at least one
registered account. Reserved guest and configured pool-bot IDs participate in placement calculations;
only positive registered IDs receive persistent RP, achievements and coin
settlement. No guest or pool-bot player row is created. Pool bots receive simulated
RP and rank changes in the session receipt for display, using their supplied starting
rank/RP, without accumulating gaming profiles, histories or achievements.
Explicit AI practice, interrupted games and event
sessions are excluded. Gaming code does not create events, registrations,
event ratings, jobs, statistics or event achievements. The rules and limits are
consumed by the optional online-game client.

Offline registration and replacement reject Frey's `code_account` flag. These
checks refresh personal information to allow a recently confirmed full account
without waiting for Mimir's profile cache. Online events continue to accept these
accounts. Apply both Frey code-account migrations, including the flag's index,
and deploy the regenerated shared protocol clients with all affected services.

### Pantheon gameplay customization

Pantheon online games use a separate event type. Event-lobby sessions capture
starting points, tonpuusen, agariyame, bankruptcy, atamahane, kazoe yakuman,
kiriage mangan, kuitan, akadora and the selected turn duration at matchmaking.
Forseti's online settings tab and Sigrun's rules preview show the same options.
See [defaults, local scoring-library setup and review assumptions](../docs/reviews/gameplay-customization.md).

Free-participation Pantheon tournaments require `Migration20261225000000`.
Their active lobbies are included in every authenticated player's `GetMyEvents`.
`RegisterPantheonLobbyPlayers` requires event admin access and registers Njord's
connected-player snapshot atomically before any seating exists. Repeated requests
preserve existing registrations. Lobby-only access never authorizes an unregistered
player for a game or Ready confirmation.

Pantheon tournament prizes additionally require `Migration20261225000001` and
Frey's `20261225-tournament-prizes` migration. Only superadmins can change prize
configuration. Finish records the final rating-table recipients and amounts in
an immutable outbox, using the same event lock as completed-session recording.
Unfinished sessions prevent prize settlement. Delivery is attempted after commit;
the `tournamentPrizes` cron job recovers pending deliveries after outages or restarts.
Frey's durable event/place receipt covers a lost reply or a crash before Mimir's
acknowledgment. Prize configuration is frozen after finish.

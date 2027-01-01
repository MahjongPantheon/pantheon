## Njord: riichi game server

### Legend

**Njord** is a Norse god, associated with wealth and fishing. See wikipedia for details :)

### Development and checks

Start the shared development stack with `./run dev --detach` from the repository root.
The service installs its locked pnpm dependencies and starts its watcher under Supervisor.

The Socket.IO endpoint is `http://njord.pantheon.local` (host port 4013).
Nginx forwards to port 4013 in development and 41131 in production.
The server and Redis game consumers are supervised together. `NJORD_WORKERS`
controls each cluster's size (defaults to at most four workers).

The server combines message counts from all socket workers and publishes one-minute
average messages/second to Hugin, replacing the per-second console logs. It counts
incoming and outgoing Socket.IO application events, including authentication, lobby
traffic, gameplay and latency probes/replies. Broadcasts count once per receiving
socket; transport heartbeats, acknowledgements and internal Redis/cluster messages are
excluded. Counters are batched over IPC once per worker per second. Each minute the
primary divides the counts by actual elapsed seconds, including idle time, and resets
them. No per-message timestamps, stored sample arrays or Redis writes are needed.

Hugin receives the gauges at `/addMetric` and exposes them at `/metrics`:

- `pantheon_socket_messages_in_per_second_avg_1m{service="njord"}`
- `pantheon_socket_messages_out_per_second_avg_1m{service="njord"}`
- `pantheon_socket_messages_per_second_avg_1m{service="njord"}` (incoming + outgoing)

The first values arrive after a full minute; idle minutes publish zeroes. The endpoint
uses `HUGIN_URL_INTERNAL`, then `HUGIN_URL`, defaulting to `http://hugin.pantheon.internal`.
Exports use the shared bounded, best-effort metrics exporter with a one-second HTTP
deadline. Unavailable monitoring never blocks gameplay; the next minute publishes a
fresh average.

Run `./run lint Njord`, `./run test Njord` and `./run task Njord build`.
HTTP API contracts come from `Common/tsclients`; regenerate them with `./run proto-gen`.
Live game snapshots include `lastRound` (3 for East-only, 7 for East-South), so
Skadi can announce the final scheduled hand before dealing without guessing rules.
Automatic abortive draws broadcast the triggering discard before settling the
round. The discard retains its Ron response window; after passes, the owner
settles the abortive draw without taking another tile or offering a meld.
The Socket.IO contract is maintained in `Common/njord.d.ts`.
Images and source production builds use `Njord/tasks.sh` through the root runner.

Guest authentication uses `clientAuth` with person ID zero and an empty token to
create a temporary identity. The response supplies a reserved negative person ID
and random token; subsequent connections reuse them. Redis stores only a token
hash and renews the session's 30-day expiry on authentication. `probe: true`
verifies credentials without joining an active game. Normal connections resume
through the existing player-to-game mapping. Guests can enter only the common
lobby or friendly rooms, use Haruka Saeki, and have the literal handle `NoName`.

Mixed games retain normal registered-player settlement, with guest seats included
when calculating places. Guest seats never receive persistent ratings, coins or
achievements. All-guest games skip account settlement. Replays and spectators
receive guest profiles locally without requesting nonexistent Frey people.

### Active-game reservations and cleanup

Only human seats receive a global player-to-game reservation. Pool profiles use
exclusive bot leases; practice and friendly robots remain local to their session.
Older leaked pool-profile indices are removed when that profile is leased again.
Orphaned profile leases become available once both their game metadata and bounded
launch lease are absent; active and still-starting sessions retain their profiles.
Finished games and explicit practice exits or challenge forfeits release player
and bot reservations before publishing the ended event. Durable ranking, reward
and replay delivery can continue without blocking a new game. Cleanup retries
transient Redis failures and never deletes a successor's reservation. An internal
owner-generation token also protects tournament retries that reuse a match ID.

Authentication resumes a valid ongoing game. Missing or invalid game metadata
clears only the matching stale player index. Pool, practice, friendly and regular
launches carry a two-minute Redis launch lease, so a reservation is preserved
while profiles or a challenge claim are still loading. Ordinary match metadata
and its participant reservations are committed atomically. Failed starts release
their records so matchmaking can retry.

Explicit exit is separate from connection loss: the existing reconnection grace
periods, challenge rewards and ranked-game cancellation rules still apply.

### Friendly matches

Any authenticated player or temporary guest can create a room and share its
`/?friendly=<room UUID>` Skadi link. Rooms have four seats, no entry cost,
and the common-lobby rules. Multiple tabs share one seat and Ready flag. Each
player can toggle Ready. Once all four seats are ready, the room owner explicitly
starts the session; the server reserves it atomically, then the worker shuffles
the starting winds and uses the normal live-game owner.
Only the room owner can fill an empty seat with an Eidolon or remove it before start.
Ownership passes to the first remaining human when the owner's last tab leaves
or expires. Existing rooms without an owner field adopt their first human member.
Eidolon 1–3 use the shared robot character and are always ready. They are local
to the session and never reserve a global player/game mapping. The last human
leaving removes the room and its bots. Bot placement keys reject stale removals.
Room mutations and player reservations use Redis compare-and-set transactions.
Socket-owned heartbeats retain background tabs; disconnects free the last tab's
seat, and stale connections from crashed workers expire after 30 seconds.
Explicit joins refresh an existing member's public character and outfit while
retaining their seat, ownership, ready flag and connections. Heartbeats reuse the
stored profile without fetching it again.
Empty rooms disappear; inactive room records expire after one day.
Once a friendly game is created, it pauses while no human has a connected tab.
Any human reconnecting within one minute resumes the game and its remaining
decision time. After a full minute without humans, the owner drops the game,
stops its bots and frees all live game/player reservations. Dropped unfinished
games do not enter history or publish a replay. Reconnecting after expiry clears
the old table instead of waiting for a snapshot of the dropped game.

Completed friendly sessions retain their replay and appear in registered players'
history, without RP, coins, ranked statistics or achievement rewards. The durable
friendly outbox calls Mimir's dedicated `RecordFriendlySession` endpoint, so an
older provider cannot interpret the result as ranked. Guests retain their existing
temporary-identity behavior. Apply Mimir's `Migration20261226000000` before deploying.

Run `bash Skadi/tests/friendly-matches.sh` for the isolated real-Redis room and
unrewarded-history flow, including full-room rejection and reconnection.

### Event lobby chat moderation

Event administrators and superadmins can open Skadi's online-player roster in an
event lobby they can access. Each list or mute request checks the authenticated
socket identity and the current Frey event permissions. Public online nicknames
are fetched in batches of at most 250; offline names and private profile fields
never enter the roster. Skadi sorts the names using its interface language.

Socket.IO lobby rooms provide live presence across the existing cluster adapter,
deduplicate multiple tabs, and remove disconnected sockets automatically. The
open roster refreshes every five seconds. Its Mute/Unmute controls affect chat
only in that lobby. Redis stores the player fields in
`njord:lobby_muted_players:<eventId>` without an expiry, so reconnecting or
restarting application workers does not clear a mute. Unmute removes the field.

Chat ingress and the queued worker broadcast both check the shared mute record.
Storage errors reject the message. Mute notifications update connected clients;
Skadi disables a muted player's input without a notice. Moderation errors use
the existing five-second popup lifetime. Socket contracts live in
`Common/njord.d.ts`; no listener or port changes are required.

Validate with `./run test Njord Skadi`, `./run lint Njord Skadi Fenrir` and
`./run task Fenrir run skadi-lobby-moderation.spec.ts --project=chromium --workers=1`.

The lobby-entry response includes the effective game rules. Event lobbies read
their authorized configuration from Mimir and use the same conversion as event
sessions. Skadi shows these rules through the first action in the event lobby;
the common lobby retains its separate rules button.

### Common-lobby bot pool

`config/bot-pool.json` configures automatic queue filling. Workers load it on startup;
`NJORD_BOT_POOL_FILE` can select an external JSON file instead of the bundled defaults.
Restart the workers after changing configuration. `enabled: false` disables filling.
The default roster contains 45 profiles with Latin, Japanese, Chinese and Korean
handles, split into 30 beginner and 15 regular bots. Each profile selects its
`pool` (`beginner` or `regular`); omitted pool fields default to `beginner` for
existing external configurations. Beginner policies default to one-draw lookahead,
regular policies to two-draw lookahead. Both rosters vary defence, danger tolerance
and response timing. These names are used literally, without translation. Each
session chooses NoName with Haruka in 70% of bot seats. The other 30% retain their pool handle and
choose Haruka (40%), Midori (50%), or uniformly one of the other sixteen teammates
(10%). These choices use the main outfits and remain fixed in that session's
profiles, snapshots, spectator feed and replay. Configured character IDs remain
accepted for compatibility; session appearance follows these probabilities.
Profiles retain their policy and response-delay combinations. All pool bots enter
new matches as Novice with zero RP, including profiles loaded from external or
older configurations. The bundled roster uses Novice throughout.
Each profile has a stable negative ID in
`-1000..-999999`, a name, character ID (including optional `_bond`), and rank.
Configured rank and starting RP remain accepted for compatibility; session creation
applies the Novice/zero-RP rule. Simulated coins default to 1,000. Profiles never
create Frey people or persistent bot wallets.

`policy` accepts `defenceEnabled`, `tenpaiDangerAdjustment`,
`oneShantenDangerAdjustment`, `twoShantenDangerAdjustment` (integer steps -12..12),
and `lookahead` (1 for first-draw evaluation, 2 for the normal two-draw policy).
Positive danger adjustments are more aggressive; negative adjustments fold earlier.
`responseDelayMs: { min, max }` controls reaction timing within 0..5,000 ms.
These options use the policy API in the published `rs-mahjong-bot-node` 0.1.0 package.

Each human request receives one random 30–60 second deadline and a pool tier based
on the authoritative Mimir gaming rank, retained across worker changes. Novice,
Rookie and guest players use beginner bots; Advanced, Expert, Master and Grandmaster
players use regular bots. Humans keep the shared common-lobby queue. A mixed-rank
table uses beginner bots if any seated human belongs to the beginner tier.
Ranks are loaded before acquiring the matchmaking lock.
Expiry fills only vacant seats; waiting humans and pending human requests
take priority. Bots never enter the human queue. A profile is leased to one session
at a time; when the selected pool cannot fill a table, people continue waiting for
humans or a free profile. Event lobbies, tournaments, explicit AI practice, and
character challenges keep their existing behavior. Normal common-lobby rules apply.

Pool games award registered players normal RP, coins, statistics and achievements.
Results show equivalent simulated bot changes, but those changes never
alter the configured bot balances. Njord retains profile snapshots for reconnects,
spectators and replays. Completed sessions release their profiles back to the pool.

Character-unlock challenges use one human, the target character at bot ID `-1`,
and Eidolons `-2`/`-3`. All three opponents use the usual Rust AI. Njord claims the
offer through Frey's internal API before creating the session; clients never
supply a target identity or scores. Rules match the common lobby with tonpuusen
enabled. Challenge results use a separate durable reward outbox and never call
gaming ratings, coin settlement or event recording.

When the last human connection drops, bot actions and decision clocks pause for
ten minutes. Reconnecting preserves remaining thinking time. An explicit forfeit
or expired grace period grants five gems. Redis leases also settle abandoned
challenges after an owner process disappears, so a saved offer cannot remain
stuck indefinitely. Reward delivery resumes after restarts. Njord records no
replay for recruitment challenges, so they have no replay link or Tenhou export.
Ordinary AI and multiplayer games keep their usual replays and timeout rules.

Mimir calls the internal `/v2/common.Njord/UpdatePantheonTournaments` Twirp
entrypoint after committed tournament changes. The endpoint requires
`X-Internal-Query-Secret` and broadcasts a refresh to game consumers over Redis.
It returns unavailable while no consumer is subscribed, allowing Mimir to retry.
Consumers refresh `ListPantheonTournaments` on startup, after Redis reconnects,
and on those notifications. The active timer uses cached tournament state and
`AdvancePantheonTournament`, so it never polls the list. Idle consumers make no
recurring discovery requests.
Only waiting tournaments and running tournaments with unfinished tables retain
the two-second update cadence for readiness deadlines, dispatch leases, current
round, and honba. Mimir retains this public progress metadata for Forseti's compact
unfinished-session list. Completed and seated tournaments do not keep polling.
Mimir also reports completion per table. Lobby updates omit a completed own table,
while other participants continue to receive their own unfinished table.
The authenticated `tournamentUnready` socket request forwards the current seating
to Mimir's atomic withdrawal RPC. A response that is already running is delivered
as a normal lobby update; it does not emit a matchmaking failure or interrupt the
coordinator's session launch.

Socket.IO uses binary MessagePack on WebSocket and HTTP polling connections, with
the versioned wire codec in `Common/socket/wire.ts`. Its commented dictionary
shortens field keys and encodes event names as small integers; application code
and `Common/njord.d.ts` retain readable names. Unknown keys, literal aliases,
Unicode, binary values, `undefined` and `null` keep their meanings.

Each player connection batches up to 32 adjacent game notifications within four
milliseconds. Every original event is delivered in order; no animation step is
coalesced away. Authentication, latency and lifecycle events flush queued work
immediately. Closing a connection cancels pending work.

Initial, new-match and explicit recovery snapshots contain the full player
projection. Later snapshots transmit changed top-level fields and explicit
deletions; the receiving decoder restores the original full `gameSnapshot` before
application listeners run. Baselines belong to individual sockets/namespaces,
never the shared server encoder. Missing sequences fail parsing and trigger the
normal reconnection/full-snapshot path. Server decoders reject client-originated
snapshot frames and batches. No opponents' concealed hands enter these projections.

Client reactions send only their server-owned request ID. The owner resolves the
actual action and authenticated actor; unavailable reactions are already passed
by the server and no longer produce redundant client `pass` replies. Packet-rate
metrics count an outgoing batch once, while application observers see each event.

Skadi's player and spectator clients, benchmark bots and fixture servers use the
same codec. Deploy Njord and Skadi together and update remote load generators:
older JSON or unwrapped MessagePack clients cannot consume wire version 2.
Existing browser tabs need to refresh after deployment. Replay files, Redis
messages, Twirp contracts and game rules retain their existing formats.

The deterministic 24-discard fixture preserves all 48 logical notifications while
reducing their transport packets from 48 to 24 and MessagePack payloads from
18,732 to 4,720 bytes (about 75%). These counts exclude Engine.IO framing;
live savings depend on snapshot changes and which notifications arrive together.

Skadi's optional `updateCosmetics` event supplies an allowlisted riichi-stick ID. The socket adapter binds them to the authenticated participant; the
match owner broadcasts its cosmetic map with `playerCosmetics` and retains it in
reconnect snapshots. Readiness also carries the participant's current choices.
Tile backs remain local to each viewer and never enter this metadata. Cosmetic
updates do not mutate the engine's round, score, action or decision-clock state.
Declaration effects are selected locally from human/bot identity; effect choices
from older clients are ignored. Snapshots and delayed spectator tables carry the
authoritative bot-player list so viewers use the same automatic effects.

Winning automation keeps each player's current choice across deals, reconnects
and additional tabs within the current session. Each new session starts with
winning off; readiness never imports a browser-wide winning preference.
Sorting and meld passing still reset; draw-and-discard retains its existing value.

Bots send Eidolon stickers through the same broadcast, spectator and replay paths
as human stickers. Each qualifying event rolls once, then chooses uniformly from
its sticker pool:

| Trigger                                           | Chance             | Stickers      | Timing                     |
| ------------------------------------------------- | ------------------ | ------------- | -------------------------- |
| Bot turn, while that bot is not in riichi         | 0.5%               | N03, B15, P02 | Start of turn              |
| Bot deals into a hand below 4,000 points          | 1%                 | P14, N07      | After the next deal starts |
| Bot deals into a hand worth at least 8,000 points | 1%                 | N06, N05, P08 | After Ron                  |
| Human deals into a bot's hand                     | 1% per winning bot | B05, P06      | After Ron                  |

Hand values exclude honba and riichi deposits. Multiple Ron uses the largest
winning hand for the losing bot's reaction. Kan replacement draws do not add a
turn reaction; chi, pon and open kan start a new turn. A queued cheap-hand reaction is
discarded when the session ends without another deal.

After changing socket serialization, run the complete regression checks from the root:

```sh
./run test
./run lint
./run lint Fenrir
./run e2e dev --workers=1 --retries=0
bash Skadi/tests/multiplayer.sh
bash Skadi/tests/pwa.sh
```

The last two commands enable Skadi's isolated multiplayer and production PWA cases,
which the default development browser run skips. `app/server/msgpack.test.ts`,
`app/server/socketWire.test.ts` and `app/server/Connection/batching.test.ts` check
binary WebSocket/polling events, ordered batching, acknowledgements, snapshot
isolation/recovery and deterministic frame/byte reductions. Fenrir's socket
observers retain per-session baselines across polling-to-WebSocket upgrades.

Round confirmation requests include an authoritative `settlement`: each player's
before/change/after score and the riichi pool before and after settlement. The game
manager captures this around its existing scoring logic, including honba and
riichi transfers. Pending-round snapshots include the same result and whether
that player has confirmed, so Skadi can restore its results screen on reconnect.
Starting the next deal clears the result from snapshots.
Riichi deposits become accepted after the declaration discard's Ron window closes.
Ron on that discard cancels the new declaration and its 1,000-point deposit;
earlier declarations and carried-over deposits remain payable to the winner.
Public kan meld notifications go to all four players before replacement-draw
notifications. Kan melds do not request a discard response; robbing-kan choices
use the existing dedicated requests, and the replacement draw supplies its own
response window and remaining live-wall count.
Closed-kan robbery offers Ron only for Kokushi Musou, subject to furiten.
If nobody is eligible, the replacement draw proceeds immediately. Added kans
use the usual Chankan eligibility check.

Closed-kan indicators open before the replacement draw. Open/added-kan indicators
open either immediately after their robbery window or on the next discard or kan
declaration, according to the reveal setting. The newly declared kan never adds
dora or ura to Chankan. In delayed mode, each subsequent kan declaration opens
the preceding indicator before its own robbery window; only the last open/added
kan's new indicator remains hidden. Rinshan Tsumo counts all indicators already
opened, including the current closed kan or an immediate-reveal open/added kan.
Serialized state, participant/spectator snapshots and replay events retain the
same timing. Other presets keep immediate kan-dora timing.
Event administrators can choose **Delayed kan-dora reveal** in the Pantheon
settings; the public rules preview and Skadi lobby rules show the saved choice.
Existing event configurations without this field retain immediate reveal.
The common lobby, friendly sessions and Tenhou presets use delayed reveal.
Changes to an event apply to new sessions; a running session retains its rules.

Accepted calls stop waiting on lower-priority choices: Ron cancels Chi, Pon and
open Kan; Pon/open Kan cancel Chi. Outstanding Ron offers remain valid for
multiple winners or for overriding a meld, with their original request and clock.
Ron announcements are sent immediately and are not replayed at settlement.
Canceled decisions lose their clocks and pending requests; late replies cannot
claim the tile. Reconnects restore only the choices still able to affect the result.
Once the live wall is empty, the final discard offers only Ron. Chi, Pon and open
Kan are unavailable; passing all Ron offers settles an exhaustive draw.

Human discard requests and reconnect snapshots include private `discardWaits`,
keyed by legal physical discard ID. Each structural wait has a zero-based tile
type and its Ron han value, or zero when no yaku is available; yakuman is separate.
The engine scores each winning tile with public dora, retained aka and confirmed
Riichi, without predicting Tsumo, a new Riichi declaration, ura or situational
bonuses. Opponents and bots do not receive these previews. Identical discards share
calculation within a decision; red and ordinary fives keep distinct values.
Completed open shapes without a yaku still allow calls and discard previews;
the preview analyzes each remaining hand instead of treating scoring rejection
as a match failure. Ron offers continue to require a qualifying yaku.

Passing Ron or seeing an opponent discard a winning wait that cannot be claimed
(for example, without a yaku) puts the player in furiten on all waits. The private
badge and Ron restriction persist through calls and reconnects until the player's
next wall or replacement draw. After Riichi, a passed Ron lasts for the rest of
the round. Furiten still allows Tsumo.

Exhaustive draw confirmations capture `revealedHands[player].waits` for the
players listed in `tenpaiIds`, using the same structural wait and Ron-value scorer
on their final concealed hand. The captured waits survive result snapshots.
Other outcomes do not expose final-hand waits, and noten hands remain private.

Scorer input sorts each meld's tile types so called sequences remain open for
win eligibility, han/fu calculation and wait previews. Stored physical meld order
is preserved for replay and table rendering.

Round confirmations include captured physical dora indicator IDs, plus ura IDs
when a winner declared riichi. Only opened indicator faces are included; Skadi
fills the remaining five-slot rows with backs and shows ura for each riichi winner.

Final Ron, Chankan and Tsumo scoring includes ura according to each winner's
riichi status, independently of the discarder. The scorer receives combined dora
bonuses; Njord separates ordinary dora and ura-dora in the emitted yaku list,
including winning tiles and concealed Kans. Wait previews use visible dora only.

### Common-lobby ranking

Completed common-lobby sessions with four human participants send initial seats,
starting/final scores and authoritative round history to Mimir's internal
`RecordGamingSession` RPC. Njord starts the request at final round settlement,
before players confirm the last round. The payload is frozen once, including
its finish time.
Event sessions, AI practice and interrupted sessions do not affect online ranks.
`MIMIR_URL_INTERNAL` overrides the existing Mimir URL for this call; the services
share `INTERNAL_QUERY_SECRET` and use the existing `/v2` endpoint and ports.
Final standings include authoritative rating changes after Mimir commits gaming
statistics and Frey acknowledges wallet settlement. An unavailable service delays
final publication. The Redis hash `njord:completed_gaming_sessions` retains pending
payloads, retried every five seconds and after worker replacement. Mimir and Frey
each deduplicate their own committed effects by session ID. Gaming tables and APIs
are separate from the event importer; common games never enter event pipelines.
Frey settles persistent coins: 5 per whole 100 score points
gained/lost, an extra 500 for first, and a zero balance floor. The same four-human
common-lobby eligibility and completion retries apply. Final changes carry optional
`coinsBefore`/`coinsAfter` balances; historical receipts may omit these fields.

### Replay storage

The authoritative engine records every completed AI, common-lobby and event game.
Completion queues a single tenhou6 JSON file at the final round settlement,
before players dismiss the results. Canceled/unfinished sessions are excluded.
Files contain a standard tenhou6 core and a versioned `pantheon` extension with
exact tile identities, full original walls and settlements.
Published player profiles include their online ranks from Mimir. An existing rank
snapshot in a queued recording takes precedence over a later profile lookup.

Set `SKADI_URL` to Skadi's public origin and `REPLAY_STORAGE_DIR` to a persistent
host folder (default `./data/replays`). Shared Compose mounts that folder at
`/var/lib/pantheon/replays`: Njord writes it, Skadi reads it through Nginx.
Each file lives under the first two characters of its UUID, for example
`ab/ab000000-0000-4000-8000-000000000001.json`. The complete filename is retained.
Public viewer URLs (`/replay/<uuid>`) and JSON URLs (`/replays/<uuid>.json`)
stay unchanged; both development and production Nginx resolve the prefix folder.
The same mount applies to development, source and image modes. Include this folder
in host backups; it is excluded from Git and Docker build contexts. No new ports
or HTTP worker are added.

Consumers migrate legacy flat JSON files on startup, independently of new replay
delivery. Serving falls back to the flat path until migration finishes. Migration
links the new path before removing the old name, is safe across concurrent
consumers/repeated runs, and refuses to overwrite different existing contents.
During deployment, update Skadi's Nginx configuration before restarting Njord
consumers so both storage layouts are readable throughout the transition.
To run it explicitly in a source checkout, use `./run task Njord migrate-replays`
as the replay directory owner. If files are owned by the container's root user,
run `./run compose exec -T -w /var/www/html/Njord njord.pantheon.internal bash tasks.sh migrate-replays`.

`ReplayFiles` retains completion jobs in Redis across consumer replacement and
retries failed profile lookups/file writes every five seconds. Writes use a
temporary file, file sync and atomic rename, so Nginx never publishes partial JSON.
Temporary files are created inside the same prefix folder as the final JSON.
The public Njord HTTP server also serves `/replays/<uuid>.tenhou6.json` for
interchange. This inline JSON contains only `ver`, `ref`, `name`, `rule`, `log`
and `sc`, with standard red-five/display fields inside `rule`; the `pantheon`
extension and other metadata are excluded. Export reads the existing replay
from its prefix folder (or the legacy flat path) without altering stored data.
At final settlement Njord dispatches the event result to Mimir, with the viewer
URL stored in `session.orig_link`. Replays and event imports start independently
of other matches that are still saving. Mimir records eligible common games in
its separate gaming tables. AI practice does not create a Mimir session.
Live-owner crash recovery is still separate from completed-replay delivery.

### Wall generation

Each session uses [Tenhou's published wall-generation algorithm](https://tenhou.net/stat/rand/sample_code.txt):
624 32-bit words from the OS initialize MT19937 using `init_by_array`. Each round
consumes 288 fresh MT words, serialized little-endian. Nine SHA-512 hashes of
128-byte blocks supply the 144 words used by the forward Fisher–Yates shuffle and
two dice. Dice use words 135 and 136, as in the sample, and the engine receives
their sum. Physical tile IDs remain `0..135`.

`GameStateManager` retains one generator for the session, including dealer repeats.
The shuffled array is reversed for Njord's forward live-wall draws; the existing
14-slot dead-wall layout and dealing logic apply. Replays retain the exact live
and dead walls. Seeds remain internal to the live owner; public seed commitments
and post-session seed publication are separate from this generator.

`NJORD_WALL_SEED` and `LiveMatchOptions.seed` continue to accept deterministic
development/test labels. SHA-512 expands each label into the 624-word seed. A label
now produces the new algorithm's wall sequence, rather than the old test PRNG's
sequence. Unset labels use fresh OS entropy once per session.

Unit tests compare all 288 MT outputs and all 136 tiles with
[Tenhou's published validation data](https://tenhou.net/stat/rand/validation.txt),
and check subsequent rounds against the original MT19937 C reference.

### AI practice games

Skadi's **Play with AI** requests `withAi: true`. A game consumer reserves one match
for the authenticated human and creates three match-local `RustBotWorker` instances.
`BotMatch` supplies participants to the shared `LiveMatch` owner; `LiveGameConnection`
transports the human's projection through per-match Redis channels. These participants run
inside the owning consumer, without extra OS processes or Frey accounts.

At creation, ordinary AI practice uses the same rank boundary as the common-lobby
bot pools: Novice, Rookie and guest players face one-draw lookahead; Advanced and
higher ranks face two-draw lookahead. Njord reads the human's authoritative gaming
rank through Mimir after reserving the new session. All three Eidolons keep that
lookahead throughout the session, including reconnects. Other policy settings use
the Rust AI defaults. Character-unlock challenges retain their default AI policy.

These opponents use `rs-mahjong-bot-node` for discards, riichi, calls, kans and wins.
Njord owns the format converters and interfaces in `app/players/rustBotAdapter.ts`;
the library exposes only common mahjong requests and decisions.
Each receives only its own hand, public table information and server-offered actions;
each keeps its own policy context, reset at the next deal. `BasicBotWorker` retains
the drawn-tile-discard/pass behavior for replacement participants and is not used
for explicitly requested AI opponents. Each actionable bot request gets an independent
random response delay of 500–2000 ms, including calls, discards and round confirmations.
Unavailable reactions pass immediately. The match keeps accepting human input during
these delays, and closing the match cancels pending replies. Started
AI sessions keep playing through disconnects using server decision clocks, with
30 seconds to reconnect after the last player tab leaves. Expiry closes the session,
stops the bots and releases its reservation. Reconnecting within that window resumes
the current snapshot and pending request without replenishing time.

See `app/mocked_worker/README.md` for ownership and recovery limits. Practice and regular
four-human matches share LiveMatch; practice supplies three RustBotWorker participants.

Njord installs `rs-mahjong-bot-node` 0.1.0 and `riichi-rs-node` 2.2.0 from npm,
pinned by its manifest and lockfile. Development, source, benchmark and production
image builds use the same published packages. No neighboring checkout, extra
BuildKit context or Rust toolchain is needed inside Njord. Install dependencies
through `./run task Njord deps` from the repository root.

Njord's development and production images include Python and the C/C++ build
toolchain for `bufferutil` and `utf-8-validate`. These WebSocket extensions fall
back to `node-gyp` when their packages have no compatible native binary, including
on Alpine ARM64. The tools also remain available when production startup installs
dependencies into its runtime volume.

The bot tests execute the real WASM package, including a complete seeded session,
per-player context isolation/reset, competing calls and preservation of the basic policy.

Run the real browser flow with
`./run task Fenrir run skadi-ai.spec.ts --project=chromium --retries=0` after preparing
Fenrir through `./run e2e dev`. The case creates a development test account.

### Decision clocks and connection quality

`LiveMatch` owns all deadlines for practice and regular matches. Each player gets
5 seconds per actionable response and a shared 20-second reserve for each round.
The reserve is spent only after the response's five seconds run out and is refilled
on the next deal, including dealer repeats. Responding stops that player's clock
immediately, even while other players are still deciding. Each subsequent request
gets a fresh five seconds, including a discard after accepting chi or pon; idle
time never consumes reserve. Requests with no available call or win
pass immediately without consuming time. An expired draw discards the drawn tile;
an expired post-chi/pon discard uses the rightmost legal tile in the sorted concealed hand.
After chi, the called type and alternative completions of the consumed sequence are illegal
discards; calls that would leave no legal discard are not offered. Legal tile IDs are private
to the caller and are also enforced for bot and manual responses.
Optional declarations on a draw are declined by that discard. Other expired action
requests pass. The client starts each countdown when its animations settle and
acknowledges presentation once. Round results allow five seconds per winner page and five seconds for the payments
page, plus each winner's yaku reveal (300 ms per item, with 200 ms gaps), a 500 ms
initial-score hold and 800 ms counter animation. Winner confirmation can skip its
reveal; the five-second countdown starts after the reveal finishes. The total clock
starts when the results sequence appears. Expiry sends the normal discard,
pass or confirmation response. Njord measures reserve use after the presentation
acknowledgement and also enforces a fixed watchdog at twice the original response
allowance (50 seconds for a fresh 5+20 decision; twice the full results-sequence
allowance for results). Presented results also expire at their full sequence deadline. Missing
clients therefore cannot stall the session. The watchdog starts when the request
is issued and cannot be extended by presentation, reconnects or additional tabs.
`gameReady` is
the initial/reconnection handshake; `readyToPlay` is the separate greeting confirmation.
The first deal and its clocks wait for every human confirmation. The handshake does not confirm round results.
Casual matchmaking and AI practice assign starting winds with a cryptographic
Fisher–Yates shuffle before publishing the match and greeting. The stored player
order is shared by the engine, clients, spectators and replays and survives
reconnects. Tournament tables retain the coordinator's assigned player order.

Snapshots contain absolute server timestamps, per-player reserves, and active
request IDs. They do not restart on disconnect, reconnect, duplicate readiness,
or a second tab. Started four-human sessions continue even when everyone is offline.
AI practice closes after its human has no connected tabs for 30 seconds; reconnecting
cancels that deadline. A 30-second startup deadline still cleans up matches that never become ready.
Deadlines and the live owner are process-local; worker-crash recovery remains
outside this implementation.

An authenticated socket answers a server probe every five seconds. Njord measures
RTT itself and smooths successive samples; client-supplied clocks do not determine
RTT or server deadlines. Each decision gets a grace allowance fixed at creation:
250 ms plus 1.5 times measured RTT, capped at 1500 ms. Results have no extra grace.
Input is timestamped in the socket adapter before crossing Redis. The displayed
clock stops at zero; grace applies to the server watchdog and does not refill the
reserve. `LiveMatchOptions.timing` provides test/embedding overrides.

#### Assumptions and questions for later review

- Results allow **5 seconds per winner and payments page**, each winner's staggered
  yaku fades, and **1.3 seconds** for score redistribution. Decision defaults are **5+20**.
- Every actionable response gets five fresh seconds, including call/win choices
  and the discard after chi/pon; all share that player's round reserve.
- Thinking time starts once presentation is usable; the server watchdog remains
  fixed at twice the original allowance from request creation.
- Should timing defaults be selectable per event/ruleset rather than only through
  `LiveMatchOptions`?
- Is the 1500 ms maximum lag allowance appropriate for the intended players?
- Skadi uses four signal bars for RTT up to 100 ms, three up to 250 ms, two up to
  500 ms, and one above that. Samples older than ten seconds show an unstable link.

### Regular multiplayer and integration testing

Four queued participants now join a LiveMatch in the game consumer. It waits for
all four gameReady messages, serializes server-held numbered response windows,
persists each resulting state to Redis, and projects each concealed hand only to
its authenticated participant. The socket adapter subscribes before announcing
match readiness and supports multiple connections and same-process reconnects.
Practice games share this owner with their RustBotWorker participants.
The old GameManager/worker reaction-collection prototype is no longer the live
socket route.

Run ./Skadi/tests/multiplayer.sh from the repository root for the four-browser,
real-Redis suite. See Skadi/README.md for case coverage. Player decisions are
decoupled in app/players; only test identity data is mocked. A fixed wall seed can
be supplied through NJORD_WALL_SEED to the worker, or through LiveMatch's seed
option in tests. Unset seeds initialize the wall generator with OS randomness.

The owner and pending response windows remain process-local. Redis snapshots do
not yet reconstruct a crashed owner, and this change does not export results to
Mimir. The standalone integration listener and decision API are excluded from
production entry points and builds.

After an owner restart, a ready or game-action command with no receiving consumer
ends the client's stranded match and clears that player's reservation. Reloading
then returns to the lobby, where the player can start a new match. The old snapshot
and match metadata remain in Redis; this does not restore play from that snapshot.

Final session results use the engine's raw points and initial seat order to break ties. Skadi keeps
that view open until dismissed; the 10-second timer applies only to intermediate round results.

### Pantheon event lobbies and completed session recording

Choose **Online event → Pantheon (Skadi)** in Forseti and register the players there.
The event ID is its Njord lobby ID; the external lobby-ID field is unused. Skadi lists
only the current player's active Pantheon events, plus the common lobby (`0`). Switching
lobbies removes the old matchmaking entry. Njord validates registrations through Mimir
before lobby access, matchmaking, and seating the four players.

Event games use the event's four-player rules configuration within the existing engine's
supported rules. Three-player games and nonstandard honba payments are rejected. Red fives
continue to use Njord's Tenhou defaults. This integration does not establish full engine
conformance with every customizable Mimir scoring option.

On normal completion, Njord queues outcomes, authoritative round settlements and the
complete versioned engine history in Redis (`njord:completed_event_sessions`). Workers retry
Mimir every 10 seconds and remove an entry only after acknowledgment. Mimir imports a match
ID once per event, atomically storing the session, rounds, ratings, player history, and raw
history archive. Event closure or later unregistration does not discard an in-progress
session's result. The completed queue survives worker restarts while Redis retains its data;
recovery of an unfinished engine after process loss remains outside this change.

Common-lobby games never enter this recording queue or create Mimir records. AI practice
stays in the common lobby; event games currently require four registered human accounts.
The existing basic bot remains available as the departed-player implementation.

Both Njord server and worker require the shared `INTERNAL_QUERY_SECRET` and
`MIMIR_URL_INTERNAL` (falling back to `MIMIR_URL`). Mimir's existing HTTP proxy accepts
history uploads up to 32 MiB; no service ports changed. Run `./run task Mimir migrate` when
upgrading to create `pantheon_session_history`. Full history is available through
`GetPantheonSessionHistory` to authenticated participants and internal services.

Questions for morning review:

- Should event organizers also be allowed to retrieve full closed-hand history when they
  did not participate? Access currently covers participants and internal services.
- Should rated event games support AI seats later? They currently require four registered
  humans, and AI practice stays unrecorded in the common lobby.
- Should there be an archive retention policy? Completed event histories are retained with
  their sessions; deleting a session cascades to its history.

### Profiling the game owner

Run `./run task Njord profile-owner review` from the root. It warms the engine,
then captures three V8 CPU profiles of eight seeded four-player tables, four rounds
each, with spectator recording. Output is in ignored `Njord/profiles.local/review/`:
open `.cpuprofile` files in Chrome DevTools and compare the JSON summaries. This
uses in-memory Redis and a deterministic discard/pass policy; it measures owner
CPU and serialization, excluding bot thinking, network waits and Socket.IO workers.
Use the separate remote benchmark for whole-server throughput and capacity.

On 29 November 2026, profiles identified repeated structural hand calculations in
discard previews, furiten projections and Riichi offers. Structural analyses now
share a 32-entry cache per round manager; scoring still uses current dora, red fives,
winds and Riichi. Previews use the scorer's discard variants instead of recalculating
every candidate hand. Tests compare these with individual thirteen-tile analyses.
The same 3,884 commands and 11,692 snapshots produced identical game-result checksums.
Across three captures, median process CPU fell from 2.40 s to 1.03 s; an independent
archive of the original source measured 2.31 s. This owner-only workload does not
establish a production messages/second improvement.

### Bot load benchmark

The root `./run benchmark` command runs N independent Socket.IO clients in a
separate disposable `njord-benchmark` container against a running Njord server.
Bot thinking, connections and report generation are accounted to that container;
Njord's container CPU and memory exclude them. N must be a multiple of four:
40 bots give ten simultaneous tables. Bots
authenticate with Frey tokens, enter a lobby, use regular multiplayer matchmaking,
confirm readiness, play complete sessions and queue again. The existing
shanten/uke-ire policy takes wins, pursues riichi and makes useful calls; it sees
only its own hand and public state. The server's rules, decision clocks, Redis
transport, scoring, replay output and result recording stay in the normal path.

Run from the repository root with the development stack already running and
Njord's source dependencies installed (normal `./run dev` preparation). The
generator reuses those files read-only and does not install packages, start
application workers or recreate the server. The original
`./run task Njord benchmark ...` command forwards to the same separate container.

```sh
# First run: create dedicated development accounts and retain their tokens.
./run benchmark --bots 16 \
  --create-accounts benchmark.local/accounts.json \
  --duration 300 --output benchmark.local/load-16.jsonl

# Reuse those accounts; a smaller N uses the first N entries.
./run benchmark --bots 16 \
  --accounts benchmark.local/accounts.json \
  --duration 300 --output benchmark.local/repeat-16.jsonl

# Fast smoke test: one complete table session, with no thinking delay.
./run benchmark --bots 4 \
  --accounts benchmark.local/accounts.json --sessions 1 \
  --think-min-ms 0 --think-max-ms 0 --duration 60 --drain-seconds 120

./run benchmark --help
```

For 200 bots (50 tables) without thinking pauses, reusing a prepared account file:

```sh
./run benchmark --bots 200 --accounts benchmark.local/accounts-200.json \
  --think-min-ms 0 --think-max-ms 0 --duration 300 \
  --output benchmark.local/load-200.jsonl
```

Use `--create-accounts` instead of `--accounts` to create that file on its first run.
Paths are relative to `Njord` inside the generator container. Sources and installed
dependencies are mounted read-only; `benchmark.local/` is the writable persistent
directory, ignored by Git and excluded from Docker build contexts. Existing account
files remain usable at the same paths. The `benchmark` Compose profile keeps the
generator out of normal stack startup, and the one-off container is removed when
the command exits. It adds no listening port and uses the existing Compose network.
The root runner sets the generator's numeric UID/GID to the invoking host user's,
so private account files and a user-owned report directory work on another machine
without changing their permissions. Run it as the user who owns those files.
Account
files are private JSON arrays of `{ "personId": 123, "authToken": "..." }`;
both account creation and report output refuse to overwrite existing files.
Setup errors identify the affected file, invalid account data, or Frey HTTP/network
failure without printing tokens or server response bodies. If a report already
exists, choose a new `--output` filename or omit `--output` to use console reports.
If accounts already exist, reuse them with `--accounts`. A failed setup removes
only its own newly created empty report so a retry can use the same output path;
partially created account files are retained.
Development account creation uses Frey's normal registration, development approval
code and authorization RPCs, requires a `.pantheon.local` Frey URL, and retains
accounts in the development database. Supply dedicated existing tokens for other
environments. Tokens must remain valid for the run; the runner does not refresh
them. Do not use the same accounts in simultaneous runs or browser sessions.
Accounts still reserved by an unfinished session are rejected when the server
announces their resumed match; wait for the old sessions to finish or create a
fresh account file before starting another benchmark.

Defaults are 500–2000 ms of random thinking time, a 100 ms connection ramp per bot,
five minutes of load, and up to thirty minutes to drain active sessions. Use
`--think-min-ms 0 --think-max-ms 0` to stress throughput. A session threshold
(`--sessions N`, completed tables) can finish earlier than the duration. Once the
threshold is reached, other active tables drain, so the final count may exceed N.
Duration includes the ramp and excludes account creation. At duration expiry or the first Ctrl+C,
queued clients cancel matchmaking and active sessions finish without requeuing.
A second signal disconnects immediately. Failures, stalled clients, sessions
without results, an expired drain deadline, or zero completed sessions produce a
nonzero exit status. Forced disconnection leaves regular sessions to finish under
server clocks; the runner never deletes server data. Set a longer drain window for
realistic thinking times and long hanchan sessions.

The default origins are `http://njord.pantheon.local` and
`http://frey.pantheon.local`. Override with `--url` and `--frey-url` as needed.
For a generator on another machine with the checkout and source dependencies
prepared, no local Njord or Frey process is required:

```sh
./run benchmark --url https://njord.example.net --bots 200 \
  --accounts benchmark.local/accounts-200.json \
  --think-min-ms 0 --think-max-ms 0 --duration 300 \
  --output benchmark.local/remote-200.jsonl
```

Use the server's client-facing HTTP(S) origin, including a port if needed; it must
accept Socket.IO connections from the generator machine. The accounts must belong
to that target deployment. `--frey-url` is only used when creating accounts;
reusing tokens needs only `--url`. Automatic account creation remains restricted
to development Frey URLs. The helper creates only its own container and network,
and never starts a local application stack.

The load-generator host's `/etc/hosts` entries are not inherited by the container.
In particular, a local Docker network may resolve `njord.pantheon.local` to a local
Njord even when the host resolves it to a remote server. Pin the remote address
inside the generator with the root runner's repeatable `--add-host HOST=IP` option:

```sh
# Replace 192.0.2.10 with the actual remote server IP.
./run benchmark --add-host njord.pantheon.local=192.0.2.10 \
  --url http://njord.pantheon.local --bots 200 \
  --accounts benchmark.local/accounts-200.json \
  --think-min-ms 0 --think-max-ms 0 --duration 300 \
  --output benchmark.local/remote-200-pinned.jsonl
```

The runner generates a temporary Compose `extra_hosts` override and removes it
when the command exits. `HOST:IP` is also accepted. Add another mapping for
`frey.pantheon.local` when creating accounts on that same remote development
deployment. This is a `./run benchmark` option; Compose's `run` command does not
accept an `--add-host` flag.

The shared Compose mapping publishes Njord HTTP on host port 4013, forwarding
through its existing Nginx; no listener or port mapping is added. Run against an
isolated test deployment or dedicated event lobby (`--lobby ID`, with all bots
registered): common-lobby matchmaking can seat other waiting players, and normal
session completion updates online ratings/coins and writes replays. Event sessions
also create Mimir records.

JSONL progress and final reports include connected clients, distinct active and
completed sessions, completed rounds, actions/s, rounds/s, sessions/s, errors,
authentication and matchmaking latency, server-measured socket RTT, session duration
and decision-advance latency. The last measure starts when a bot sends a response
and stops when a snapshot removes/replaces its clock. It includes other players'
remaining thinking time plus engine/Redis/network work; it is not an isolated RPC
or engine latency. Percentiles use the most recent 4096 samples per measure;
counts, means and maxima cover the whole run. Rates cover the interval since the
previous report. Final `activeSessions` identifies sessions left unfinished.

For capacity estimates, compare identical runs at increasing N (for example 4, 16,
32, 64) after a warmup. Record the server revision, execution mode, worker count,
hardware and thinking delay. Measure Njord and Redis alongside the JSONL report:

```sh
./run compose stats njord.pantheon.internal redis.pantheon.internal
```

Use the monitoring Compose profile for historical cAdvisor/Grafana measurements;
include Frey and Mimir when measuring full-platform load. Look for rising CPU,
RSS, RTT and decision-advance percentiles, stalled games or falling completed-round
throughput. Estimate memory per additional table from the difference between idle
RSS and stable loaded RSS divided by active tables. Treat CPU/table and extrapolated
capacity as specific to the measured pace and rules. Confirm the chosen N with a
sustained run; a short smoke test is not a capacity result.

The report's `generator` CPU, RSS and event-loop delay describe the bot process.
`./run runtime stats` shows it as a separate `pantheon-njord-benchmark-run-...`
container alongside Njord. The containers still share host CPU, memory and network
capacity, so a saturated generator can slow the server. For independent hardware,
run the generator from another machine with this checkout and installed Njord source
dependencies, using `./run benchmark ... --url https://your-njord` (and a prepared
account file), or run the TypeScript entry point directly with
`cd Njord && pnpm exec tsx app/benchmark/main.ts ... --url https://your-njord`.
An image-only deployment also needs a checkout with the source dependencies prepared
for the generator; the command does not install them into a live production server.
Check generator event-loop delay to ensure the load source is keeping up. This
models headless players; it does not measure Skadi rendering or browser assets.

### Pantheon gameplay customization

Pantheon online games use a separate event type. Event-lobby sessions capture
starting points, tonpuusen, agariyame, bankruptcy, atamahane, kazoe yakuman,
kiriage mangan, kuitan, akadora and the selected turn duration at matchmaking.
Forseti's online settings tab and Sigrun's rules preview show the same options.
See [defaults, local scoring-library setup and review assumptions](../docs/reviews/gameplay-customization.md).

Forseti also offers independent **Dora highlights** and **Wait popups** switches.
Missing settings keep both enabled. Each match captures the event's choices;
participant snapshots, delayed broadcasts and replay recordings preserve them.
Disabling waits skips optional discard/revealed-hand hint calculation without
changing legal actions, scoring, tenpai declarations or mandatory hand reveals.

### Delayed spectators

Four-player sessions publish a delayed, read-only broadcast. Four ordinary
benchmark accounts qualify; AI practice sessions do not. Any signed-in user can
watch, including users who are not registered for the event. Spectator sockets
authenticate separately and never resume a player session or install player
command handlers. Players receive no spectator identities or presence count.

Forseti configures event-lobby delays from 0 to 900 seconds, default 300. Common
lobby uses 300 seconds. The owner freezes the delay at the first deal. Apply
Mimir's `Migration20261128000000` before running this version.

`Common/spectator.ts` defines the socket protocol. The live owner projects all four
hands and public table state, excluding walls, seeds and decision offers. Redis
sorted sets retain numbered deltas and periodic checkpoints for the delay window
plus a short margin. Socket processes poll once per watched table and release
only the prefix older than its frozen delay. Late joins and reconnects rebuild a
snapshot at that same cutoff. Redis keys expire after the last write plus the
delay and one hour; do not flush the shared Redis database to remove broadcasts.

Finished sessions remain listed through their delayed ending. Existing viewers
receive final standings; new visitors after that point see an ended message.
Njord publishes the public replay, including the wall, at final settlement.
Anyone with the replay link can see the outcome before the delayed feed ends.
Lost live owners are not recovered by this feature. Viewers
drain the available prefix and then see an interruption after the stale-owner
timeout. No ports, proxies or Compose mappings change.

See [behavior, review questions and manual checks](../docs/reviews/spectator-mode.md).

Mimir data reads and completed-session imports retry transient failures eight times,
starting at 50 ms and doubling each delay. Imports retain the same match ID, whose
Mimir receipt prevents duplicate sessions. Each attempt has its own HTTP timeout.

Free tournament invitations use Skadi's `/?lobby=EVENT_ID` URL. Lobby authorization
permits signed-in visitors before registration only for events with free
participation enabled. Game authorization and readiness still require registration.
The internal `GetPantheonLobbyPlayers` RPC snapshots connected Socket.IO rooms
across server workers, excludes anonymous identities and deduplicates tabs.

Completed AI practice for registered players is delivered to Mimir through the
separate `RecordPracticeSession` RPC and `njord:completed_practice_sessions` Redis
outbox. It appears as AI practice in profile history, without ratings, ranked
statistics, achievement progress or wallet rewards. Interrupted games, guests
and character challenges do not enter this history. Replay storage is unchanged;
previously completed practice games are not backfilled. Deploy Mimir migration
`Migration20261228000000` and the new RPC before updated Njord consumers.

The ongoing-games list publishes current round/honba as public metadata. It updates
on progress changes and existing checkpoints, without reading concealed snapshots
for a list request. Results and the delayed broadcast tail retain the played hand
while engine counters advance; owners without progress metadata leave it unknown.

Friendly games stay in the ongoing-games list and playing-table count. Their
owner publishes an explicit `friendly` metadata flag; Skadi shows a translated
Friendly match label alongside round progress. Regular games keep their existing
labels, and older metadata without the flag remains compatible.

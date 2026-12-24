# Njord and Skadi working context

## Character collection (24 November 2026)

Persistent character ownership, selection and silver/gold tickets now live in
Frey's existing online account, with authenticated Twirp purchase/draw/selection
RPCs and idempotent receipts. Default gifts are female1/female2, selected female1;
the 18-character catalog excludes Eidolon. Frey supplies stable IDs. Skadi owns
the [English names and stories](../../Skadi/app/i18n/characters.ts) and their
translations. See [the Academy setting](Skadi_Little_Sparrow.md).
A used lucky ticket gives two wishing crystals when the team is complete.
An unanswered invitation while growing the team gives one.
Skadi has the ticket counters/shop, collection and information UI, and uses public
selected character IDs for gameplay portraits, including late profile loading.
See the service READMEs and [review assumptions](../../docs/reviews/skadi-character-collection.md).
Apply Frey's additive `20261124-online-ticket-characters` migration. No ports change.

## Event/result follow-up (22 November 2026)

Authoritative clocks, RTT signal strength, awaited meld slides/fades, final
standings and Pantheon event integration are implemented. Forseti creates online
Pantheon events; Skadi lists active registrations and joins their server lobbies.
Completed event games use an acknowledged Redis-to-Mimir import with full history.
Common games remain unrecorded. Mimir's history migration and 32 MiB proxy body
limit are required; shared port mappings are unchanged. See the service READMEs
and newest architecture sections for details and morning-review assumptions.
All twelve root service suites pass. SKADI-030/031 cover final results and the real
event setup/recording flow. Full engine rule conformance and unfinished-owner
crash recovery remain separate work.


## Decision clocks (22 November 2026)

The shared live owner now enforces 5-second responses plus a shared 20-second
reserve for each player per round, and a separate 10-second results deadline.
Started sessions continue through disconnects; reconnects do not replenish time.
This replaces the old 30-second abandonment cleanup for started sessions. Startup
readiness still expires after 30 seconds. Authenticated server RTT probes provide
bounded input grace and clock-offset estimates. Skadi's `GameStatus` renders live
clocks and mobile-style signal bars independently of animation playback. See the
service README's recorded assumptions/questions and the architecture updates.

## Rust AI integration (22 November 2026)

Explicit AI matchmaking now uses three `RustBotWorker` participants backed by the
neighboring `rs-mahjong-bot/release/node` package. Each bot sees only its own hand
and public table information and keeps separate policy context, reset each deal.
`BasicBotWorker` remains the simple replacement implementation. The service README
describes local-package installation and Compose/build setup. Earlier notes about
practice bots always discarding the drawn tile are historical; browser checks now
allow declarations, early wins and varying turn counts.

## Multiplayer follow-up (20 November 2026)

The regular socket path now shares a serial LiveMatch owner with AI practice:
Njord/app/worker/LiveMatch/LiveMatch.ts, the server's LiveGameConnection, and
attachConnections. Four participants complete the same subscribe/readiness
handshake; reactions use server-held numbered requests and authenticated identity.
The old generic GameManager/Redis reaction collector remains legacy code, outside
the live socket route. Its historical gaps listed below do not describe the new
owner. Worker-crash recovery and Mimir export remain unimplemented.

Skadi now preserves each participant's fixed seat, orients the camera to that seat,
accepts safe snapshots for regular matches, offers server-provided chi/pon/kan
choices, validates riichi discards, and reconciles called physical tiles.
Player strategy is separate in Njord/app/players. See Skadi/README.md and
Njord/app/players/README.md for the real-Redis four-browser workflow, seed control,
coverage, limitations and retained questions. The notes below retain earlier
source-review/validation history; use the current sources for live behavior.


Updated 20 November 2026 for ordered animation presentation, canvas testability, and basic AI practice, following the source review of commit `2ce74c43c`. Detailed maps: [Njord architecture](Njord_Architecture.md), [Skadi architecture](Skadi_Architecture.md). Repository vocabulary: [terminology](../../docs/technical/terminology.md) and [glossary](Pantheon_Glossary.md). Network authority: [service ports](Pantheon_Service_Ports.md).

## Current position

Njord's AI practice path now connects one human and three bots to the real tile-by-tile engine. Skadi opens the dealt table, sends game actions, and resumes the same match after a short disconnect. The regular four-human path, advanced UI declarations, complete session validation, and result export remain unfinished. The regular Join match request is unchanged.

Canvas testing now has three layers: Socket.IO/state unit tests, Babylon NullEngine behavior tests (including asynchronous queue readiness), and deterministic Chromium scene cases with real tile picking and screenshot baselines. The development harness at `/__scene-tests__` uses the actual store/table/overlay with fixed scenarios and no Njord connection; production builds exclude it. SKADI-001 remains the separate real-service browser flow. See [Skadi architecture](Skadi_Architecture.md#canvas-testability) and the [testing guide](../../Skadi/README.md#testing-the-canvas).

Animation playback now has a separate ordered presentation queue: socket state stays immediate, while the table, turn indicator, and overlay advance together. Inputs remain locked until presentation catches up. Accepted discards drive animation once; duplicate snapshots do not replay it. Closed hands sort on deal and discard, while tile placement resets hover handlers and offsets. Single ownership of pooled tiles prevents clearing an old river from hiding a tile already reused in the next hand. The scene harness has a manual fast-bot toggle and per-tile/presentation diagnostics; SKADI-005 exercises the burst and subsequent real pointer hover.

The previous chat investigation fixed a client ordering bug, now committed as `2ce74c43c`: Skadi requested entry before socket authentication finished; Njord ignored that unauthenticated request, leaving no connection lobby against which to deliver the echo. Skadi now retains the requested lobby, authenticates on each connection, and joins after successful authentication. Lobby `0` must remain a valid value.

Keep three distinct contract/state boundaries in mind:

| Boundary | Authority |
| --- | --- |
| HTTP identity/event APIs | [Common/proto](../../Common/proto), generated clients in `Common/tsclients/proto`; Frey owns identity and Mimir owns recorded event/session data. |
| Socket events and engine action types | Hand-maintained [Common/njord.d.ts](../../Common/njord.d.ts), referenced by each service's local declaration file. This is compile-time typing, not a runtime validator. |
| Redis queue envelopes and keys | [Njord/app/util/redisSchema.ts](../../Njord/app/util/redisSchema.ts); do not confuse envelopes with their nested actions. |

Pantheon calls one hand/deal a **round** and a complete game a **session**. Existing Njord symbols use `game`, and socket `matchId` is a Njord UUID, not Mimir's representational/session hash. Current Skadi treats event ID as lobby ID with `0` as the special common lobby; the server does not establish an event-permission model from that convention.

## Lobby/chat path to trace first

```mermaid
sequenceDiagram
  participant UI as Skadi UI / Redux
  participant WS as WebSocketApi
  participant S as Njord LobbyManager
  participant R as Redis
  participant W as GameWorker
  UI->>WS: remember enterLobby(lobby)
  WS->>S: clientAuth
  Note over S: Frey authorization request
  S-->>WS: clientAuthResult
  WS->>S: enterLobby after success
  S->>R: LPUSH lobby queue, PUBLISH ingress
  R-->>W: wake consumer, RPOP request
  W->>R: write membership, PUBLISH lobbyEntered
  R-->>S: membership notification
  S-->>WS: lobbyEntered with statistics
  WS-->>UI: INGRESS_LOBBY_ENTERED
  UI->>WS: EGRESS_LOBBY_CHAT
  WS->>S: lobbyChatMessage
  S->>R: queue request and publish wake-up
  R-->>W: consume chat request
  W->>R: PUBLISH egress_lobbyChat
  R-->>S: broadcast chat
  Note over S: deliver only if event lobby equals connection lobby
  S-->>WS: lobbyChatMessage including sender
  WS-->>UI: reducer appends only for current Redux lobby
```

Sources: [MainScreen](../../Skadi/app/gui/components/MainScreen.tsx), [middleware](../../Skadi/app/backend/store/middlewares.ts), [WebSocketApi](../../Skadi/app/backend/api/WebSocketApi.ts), [LobbyManager](../../Njord/app/server/LobbyManager/LobbyManager.ts), [WorkerConnector](../../Njord/app/server/WorkerConnector/WorkerConnector.ts), [GameWorker](../../Njord/app/worker/GameWorker.ts), and [reducer](../../Skadi/app/backend/store/reducers.ts).

There is no chat-history store, message ID, application-level delivery acknowledgement, or optimistic client append. The sender depends on the same broadcast path as other recipients. A successful socket emit or Redis publish alone does not prove the message was displayed.

## AI practice path

1. Skadi sends `requestMatchmaking({ lobby, withAi: true })` after lobby entry.
2. The winning Njord consumer reserves the human with `SET NX` and creates `BotMatch` with three independent `BasicBotWorker` participants (`-1`, `-2`, `-3`). These run inside that consumer; they do not log in as fake accounts.
3. The owner subscribes before publishing readiness. `LiveGameConnection` subscribes before emitting `matchReady`; Skadi processes it and sends `gameReady` before dealing begins.
4. One serial engine owner collects server-held numbered requests, applies reactions, and emits only the human's projection. Bots discard the exact drawn physical tile, pass all declarations, confirm round endings, and wait for their requests.
5. On the last human socket's disconnect, a 30-second grace period begins. Reconnecting cancels it and sends a safe snapshot plus the pending request. Expiry disconnects bots and removes AI metadata/game data/human mapping. Multiple tabs are tracked independently.

See [BotMatch](../../Njord/app/mocked_worker/BotMatch.ts), [socket adapter](../../Njord/app/server/GameManager/LiveGameConnection.ts), and [participant README](../../Njord/app/mocked_worker/README.md). The AI path bypasses generic egress-envelope and callback-routing defects. Pending windows and engine ownership are in memory: Redis snapshots do not yet support worker-crash reconstruction, and an owner crash can leave stale metadata.

## Redis map

All names below come from [redisSchema.ts](../../Njord/app/util/redisSchema.ts). `lobbyId`, `playerId`, `gameId`, and `event` are template parameters.

| Use | Payload/list | Wake-up or egress channel |
| --- | --- | --- |
| Lobby commands | `njord:queue_ingress:lobby`: `{ playerId, lobbyId, action }` | `njord:channel_ingress:lobby_events` |
| Lobby results, including chat | Direct `LobbyEventsEgressType` payload | `njord:channel_egress:lobby_events` |
| Matchmaking requests | `njord:queue_ingress:matchmaking` | `njord:channel_ingress:matchmaking_events` |
| Game commands | `njord:queue_ingress:games`: `{ gameId, inResponseTo, action }` | `njord:channel_ingress:game_events` |
| Per-player game output | `njord:queue_egress:games_of:${playerId}`: `{ playerId, gameId, action }` | `njord:channel_egress:game_events` with `egress_gameQueueAppended`; outcome broadcasts use the same channel with an event payload |
| AI game commands | Direct `AiMatchCommand`: ready/disconnected socket ID or numbered human reaction | `njord:channel_ingress:ai_game:${gameId}` |
| AI game output | Direct `AiMatchUpdate`: human action, safe snapshot, or ended notification | `njord:channel_egress:ai_game:${gameId}` |
| Connection changes | `njord:queue:connection_status` | `njord:channel_ingress:connection_status` |
| Generic bot replacement notifications | `njord:mocked_connections:${gameId}` | No working disconnected-human replacement consumer; AI practice uses the dedicated channels above |

| Shared state | Contents |
| --- | --- |
| `njord:players_in_lobby` | Hash from person ID to lobby ID |
| `njord:player_lobby_status:${playerId}` | Hash of lobby connection status; temporary disconnect uses field expiry |
| `njord:data:matchmaking:${lobbyId}` | JSON waiting-player list |
| `njord:players_in_game:${playerId}` | Njord game UUID |
| `njord:ai_game:${gameId}` | AI human, lobby ID, and four participant IDs |
| `njord:data:game:${gameId}` | Serialized `CurrentState` through the JSON wrapper |
| `njord:locks:game:${gameId}`, `njord:locks:matchmaking:${lobbyId}` | Counter-based coordination |
| `njord:confirmations:${gameId}:${event}` | Collected reactions/confirmations keyed by player |
| `njord:mocked_players:${gameId}` | Replacement-player bookkeeping |

The schema also defines per-lobby `lobby_chat` ingress/egress channels and a connection-status egress channel. Those names do not describe the implemented chat route; active lobby chat uses the shared lobby-events channels above.

The [Redis wrapper](../../Njord/app/util/RedisClient.ts) uses three connections and JSON serialization. Its mock differs from the real list behavior: a mock `rPop()` can wait for a later push, whereas real `RPOP` returns empty immediately and the wrapper throws. Neither mock behavior nor generic TypeScript types prove real envelope compatibility or timing.

## Reliability assumptions to avoid

- Pub/sub notifications are transient. Current consumers pop once per wake-up; there is no startup backlog drain, consumer acknowledgement, pending-work recovery, or dead-letter flow.
- `LPUSH` and `PUBLISH` are separate operations. Retrying the combined operation after a partial failure can duplicate list entries; missed wake-ups can leave queued work waiting.
- Lobby results/chat use pub/sub directly and have no replay after disconnect. No durable chat retention is configured by this application flow.
- Generic gameplay response hashes are keyed by action type. AI windows have unique request IDs and reject stale reactions, but are in memory and use transient pub/sub without durable replay.
- The Socket.IO cluster adapter routes within a socket-server cluster; application Redis queues do not automatically solve per-player routing across connections/processes.
- Supervisor/HTTP readiness is not an application-level Redis-consumer or gameplay health check.

## Follow-up order from this architecture review

These are remaining work packages. The basic AI slice is implemented; its scope does not repair the generic multiplayer path. Detailed evidence and owning files are in the two architecture notes.

| Priority | Work package | Useful acceptance evidence |
| --- | --- | --- |
| First | Extend authoritative identity/legality checks to generic gameplay | Frey false rejection and AI actor/window checks are implemented; generic commands still need the same authority plus complete meld validation. |
| First | Complete event-lobby switching and chat errors in Skadi | Fresh login, credential restore, and Redux identity are fixed; changing events must perform a real lobby transition and show chat errors. |
| First | Repair game egress envelopes and per-player routing | Two users on one socket-server child and users on different children each receive only their own projected actions; multiple tabs and disconnect cleanup are defined. |
| Next | Connect matchmaking to real engine startup and persistence | Four queued players receive a dealt initial round through the production factory; scores survive engine reconstruction; every accepted move persists exactly once. |
| Next | Recover AI owners after worker failure and generalize command windows | Persist/restore pending requests and ownership, detect stale metadata, and define durable retry/replay semantics. AI socket reload already restores the snapshot and current request while the owner survives. |
| Next | Complete scene reconciliation and generic seat mapping | AI local seat, initial hydration, disposal, drawn-tile identity, ordered fast-update playback, and hand/river tile reuse are fixed. Extend coverage to human declarations, skipped-update recovery, and resource cancellation; extend stable seat handling to generic gameplay. |
| Later | Extend bots, configurable rules, recorded results, and chat history policy | Basic bots are implemented. Rules need explicit event mapping, Mimir export must be idempotent, and retention requirements must precede chat persistence. |

Keep scope bounded. Preserve synchronous engine behavior and tests while fixing integration seams. Do not rewrite the renderer or distributed transport as a prerequisite for a focused lobby fix. Follow [root guidance](../../AGENTS.md) for owning-service boundaries and test commands.

## Diagnostics and validation

Run from the repository root; use [README](../../README.md), the [runner](../../bin/pantheon), and the [port reference](Pantheon_Service_Ports.md). Development hostnames route through Nginx; internal container names/ports and browser-facing URLs are different concerns. Njord uses `REDIS_HOST`, `REDIS_PORT`, `REDIS_USERNAME`, `REDIS_PASSWORD`, `FREY_URL`, `HUGIN_URL`, `ROOT_HOST`, `NJORD_PORT`, and `NJORD_WORKERS`; Skadi uses browser-facing public `VITE_*` settings including `VITE_NJORD_URL`. Never copy credentials into notes or logs.

```bash
./run status
./run compose logs --tail=100 njord.pantheon.internal redis.pantheon.internal
./run exec Njord supervisorctl status
./run lint Njord Skadi
./run test Njord Skadi
```

`./run status` is the status command. `./run dev` starts/builds the stack; it does not accept `status` as an operation. Start development deliberately with `./run dev --detach`. If a watcher must recover after infrastructure is available, use `./run restart-watcher Njord`; the production `reload` task targets different Supervisor programs. Do not change stack modes to inspect status.

For a missing chat message, check in order: socket authentication result; `enterLobby` after that result; `lobbyEntered`; outgoing lobby ID versus server and Redux membership; lobby ingress queue/subscribers; `egress_lobbyChat`; socket callback; reducer filter; rendered message. Use isolated diagnostic IDs and clean up only the data created for that probe. Do not flush shared Redis.

Validation evidence from the preceding chat investigation on 20 November 2026, against this code snapshot:

- Redis returned `PONG`, an isolated pub/sub round trip succeeded, and four lobby ingress subscribers were present.
- An isolated `LobbyManager -> Redis -> running GameWorker -> LobbyManager` join/chat echo succeeded and diagnostic membership was removed. This was not a browser/Frey-authenticated session test.
- Skadi's six Socket.IO-mocked tests and Njord's 141 tests passed; Njord also reported two skipped tests. Skadi types/formatting and changed-file lint passed; full Skadi lint reported 42 existing findings.
- Infrastructure validation passed with 76 tests and one skip, plus Compose invariants. These are historical observations, not a promise about the currently running stack.
- Browser UI verification was unavailable in that investigation; React Doctor could not compare changes because container Git metadata was unavailable. No complete game flow was demonstrated.

AI implementation validation on 20 November 2026:

- `./run test Njord Skadi`: 147 Njord tests passed with two skipped; ten Skadi tests passed. Bot owner tests use the real engine and cover an exhaustive round, turn ordering, stale/invalid commands, and 30-second reconnect/expiry behavior. A Babylon NullEngine test covers repeated snapshots, tile zero, and replacing hands/discards at a new deal.
- [SKADI-001](../../Fenrir/testcases/skadi-001-practice-bots.md) passed through Chromium against the development stack: real login, AI deal, three human turns with all three bots responding, an exhaustive round and next deal, no scene exceptions, and same-match reload recovery. The viewport is 960 by 720 to keep local software rendering manageable. It does not cover a whole scored session or advanced human declarations.
- Production builds and container type/format checks pass. Full service lint still reports 43 Njord and 40 Skadi experimental-code findings; new bot/adapter modules and Fenrir lint cleanly. React Doctor reports no new issues with the unchanged score of 66, comparing client changes against a temporary baseline because service containers lack the host Git directory.
- Infrastructure validation passed 76 tests with one skip and Compose invariants. No port assignments changed. `SKADI_URL` is included in development/e2e examples for Fenrir.

Canvas testability validation on 20 November 2026:

- `./run test Skadi`: 15 tests passed, including five new animation-queue checks and real NullEngine scene isolation/disposal.
- `./run task Fenrir run skadi-scene.spec.ts --project=chromium --workers=1 --retries=0 --repeat-each=2`: all six runs passed against visually inspected Chromium/Linux baselines. The cases exercise the actual rendered scene, physical tile-zero picking, and repeat-round reset without a real game socket.
- Skadi and Fenrir container type/format checks pass; Fenrir lint passes. Full Skadi lint reports 38 existing findings, down from the 40 at the start of this change. No lint rules were disabled.
- A fresh React Doctor comparison keeps the full score at 62 before/after. It removes two effect-dependency warnings and reports two sequential-readiness-loop warnings; these waits must remain ordered. The comparison used temporary container checkouts because the service container lacks the host Git metadata.
- `./run task Skadi build` passes; scanning its generated JavaScript finds no development route, fixture match, scenario, or bridge markers.
- The existing real-service SKADI-001 AI flow passed again after the scene startup and queue changes: real login, bot turns, exhaustive round/next deal, and same-match reload.
- No ports or container/runner configuration changed. Follow the baseline-update instructions in Skadi's README and review changed images before accepting them.

Animation playback validation on 20 November 2026:

- `./run test Skadi`: 21 tests passed, including real NullEngine animation frames, pooled-tile ownership across deals, ordered presentation, and Socket.IO acting-seat mapping.
- The four Chromium scene cases SKADI-002 through SKADI-005 passed after the final ownership fix. Existing screenshot baselines are unchanged. SKADI-005 also passed twice consecutively before that final fix.
- Skadi and Fenrir type/format checks pass, and Fenrir lint passes. Skadi lint reports 29 existing findings, down from 38 at the start; no rules were disabled. React Doctor finds no new changed-scope issues and keeps the full score at 62 before/after.
- SKADI-001 passed against the real services after the final ownership fix: login, three bot responses per human turn, exhaustive round, next deal, and same-match reload. The isolated run completed in 4.3 minutes with the existing timeouts. Avoid running this software-rendered flow alongside CPU-intensive builds; a preceding contended run exhausted the round-polling budget near the end of the round.

- The final Skadi production build passes, and scanning all 101 JavaScript bundles finds no development harness or fixture markers. No dependency, protocol, port, runner, or container configuration changed.

For a new behavior change, rerun focused container checks and inspect `tmp/<service>_*.log`. Use real browser/integration flows in addition to mocks. Runner/container changes require `./run infra-test`; new Fenrir cases also need their `Fenrir/testcases` descriptions.

## Updating this context

Update the review date/commit and the affected flow, gap, and validation entries when a finding is fixed. Keep proposed designs separate from implemented behavior. Link to owning source instead of copying entire contracts or generated code. The [riichi rules reference](Riichi_Mahjong_Rules.md) describes source rules and future production requirements; Njord's local Tenhou/EMA/WRC presets and experimental engine must be evaluated independently for conformance.

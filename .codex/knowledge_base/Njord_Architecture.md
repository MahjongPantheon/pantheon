# Njord architecture and implementation status

## Automatic winning within a session

The live match owner retains each player's winning toggle across deals and
reconnects. New sessions initialize it off. There is no separate retention
preference in browser storage, readiness payloads, or automation patches.

## Event recording and final results (22 November 2026)

Pantheon is now an online platform in the shared contracts. `PantheonClient` calls
Mimir's internal `GetPantheonEventConfig` for registration checks and event rules.
Socket lobby entry/chat/matchmaking and four-player seating enforce eligibility;
AI practice stays in common lobby 0. Switching lobbies removes old matchmaking.

Completed event `LiveMatch` sessions enqueue authoritative round settlements and
versioned full table history before releasing their reservations. `EventSessions`
retries the Redis hash until Mimir acknowledges the idempotent event/match import.
Mimir serializes imports per event and stores rounds, ratings, player history and
the raw archive in one transaction. Common games do not collect/export an archive.
Closed-hand history retrieval requires participant authentication or internal trust.
The additive Mimir migration creates `pantheon_session_history`; no ports changed.

Normal `ended` updates carry final players/scores; aborted owners omit them. Skadi
keeps completed results until explicit dismissal. The 10-second round-results clock
is separate. See Njord/README.md for supported rules and morning-review assumptions.
Unfinished process-crash recovery remains outside this implementation.

## Server clocks and latency (22 November 2026)

`LiveMatch` now owns per-request decision clocks via `DecisionClocks`: 5 seconds
plus a shared 20-second per-player reserve, refilled on every deal. Unavailable
actions pass immediately. Expiry passes optional reactions, discards the drawn
tile (or the rightmost sorted tile after chi/pon), and confirms results after
10 seconds. Started sessions keep progressing even with no connected humans;
only undealt sessions retain a 30-second startup cleanup deadline. Reconnects and
extra tabs preserve the active deadline and reserve.

Snapshots include `GameTimingState` with absolute timestamps and numbered clocks.
`ConnectionMonitor` probes authenticated sockets every five seconds, measures RTT
on the server, and relays smoothed samples to the owner. Each decision fixes a
250 ms + 1.5 RTT grace period capped at 1500 ms. Socket reactions are timestamped
before Redis publication. Skadi displays server clocks and connection strength;
it does not execute timeout actions. See Njord/README.md for assumptions and open
review questions. Timer state shares the existing process-lifetime limitation of
the owner; crash recovery is not added.

## Rust AI integration (22 November 2026)

Explicit `withAi: true` matches now create three `app/players/RustBotWorker`
participants through `BotMatch`. They use the published `rs-mahjong-bot-node`
package, preserve separate caller-owned policy context and reset it on each deal.
`LiveMatch` accepts the common `BotWorker` interface and supplies only one concealed
hand plus public table data. Physical dora indicators come from the round manager;
rules match the current engine ruleset. Bot reactions pass the same response-window
validator as human reactions. `BasicBotWorker` retains its simple replacement policy;
this change does not complete the older disconnected-player replacement queues.
The service README documents the npm dependency used in every build mode.
Earlier descriptions of practice tsumogiri bots
below are historical.

## Multiplayer follow-up (20 November 2026)

Regular matchmaking now creates worker/LiveMatch/LiveMatch, sharing its serial
engine owner with practice BotMatch. server/attachConnections installs
LiveGameConnection for both modes. Four humans must signal readiness before a
regular deal; per-player output and server-held numbered response windows replace
the legacy generic GameManager route. Safe Redis snapshots are persisted after
accepted windows. Score reconstruction preserves existing scores; honba transfers
charge opponents and awarded riichi pots are cleared.

The historical generic-path gaps below apply to the retired transport, rather than
the new owner. In-memory ownership and worker-crash recovery remain limitations; event result
export is implemented as described above. app/players contains the independent shanten/uke-ire strategy.
Skadi/README.md documents the four-browser, real-Redis integration suite and
ephemeral listener; test identity data alone is mocked.


Updated 20 November 2026 for the basic AI practice implementation, following the architecture review of commit `2ce74c43c`. Start with [shared working context](Njord_Skadi_Working_Context.md) for integration, diagnostics, and priorities; see [Skadi architecture](Skadi_Architecture.md) for the client. Findings below distinguish the new AI path from the remaining generic multiplayer prototype.

## Purpose and boundaries

Njord is an experimental four-player, tile-by-tile riichi server. AI practice connects one human and three bots to the real game/round engine and `riichi-rs-node` scoring. Generic four-human orchestration remains unfinished. Mimir owns recorded sessions, events, ratings, and results; completed Pantheon event sessions are exported through the path described above.

The intended boundary is explicit in the [server README](../../Njord/app/server/README.md) and [worker README](../../Njord/app/worker/README.md): socket processes handle connections and lightweight player concerns; game consumers perform state changes; the two communicate through Redis. Preserve that separation when implementing fixes.

## Runtime topology

```mermaid
flowchart LR
  Client[Skadi / Socket.IO client] --> Nginx[Njord Nginx]
  Nginx --> Primary[server.ts primary / sticky routing]
  Primary --> Sockets[Socket.IO child processes]
  Sockets --> Frey[Frey QuickAuthorize]
  Sockets <--> Redis[Redis lists, hashes, strings and pub/sub]
  Redis <--> Consumers[worker.ts child processes / GameWorker]
  Consumers --> Engine[GameStateManager / RoundStateManager]
```

| Component | Source and responsibility |
| --- | --- |
| Socket entry point | [server.ts](../../Njord/server.ts) loads the selected dotenv file and calls [runServer](../../Njord/app/server/index.ts). The primary owns the HTTP listener, sticky routing, and cluster setup; children create Socket.IO servers and connect to Frey/Redis. |
| Consumer entry point | [worker.ts](../../Njord/worker.ts) calls [runWorker](../../Njord/app/worker/index.ts). Each child subscribes to lobby, matchmaking, connection-status, and game ingress notifications. Consumers have no HTTP listener. |
| Development | [start-dev.sh](../../Njord/start-dev.sh) runs both entry points with `tsx watch` under the shared Supervisor development program. |
| Production | [supervisord.conf](../../Njord/supervisord.conf) runs `node server.js` and `node worker.js` from `Njord-dist`. Each of these processes creates its own cluster. |
| Parallelism | Both entry points use `NJORD_WORKERS`, defaulting to at most four children **per cluster**. This is not a limit of four Node processes for the container. |

Ports and routes are in the [service port reference](Pantheon_Service_Ports.md): host publication `4013 -> 80`; Nginx sends development traffic to container-local `4013` and production traffic to `41131`. Supervisor control is container-local `30018`. The [health check](../../Common/ContainerRuntime/healthcheck.mjs) combines preparation/Supervisor state with listeners; it does not exercise a queue or prove that every cluster child still works.

The server uses the Socket.IO **cluster adapter**, not a Redis Socket.IO adapter. Application messages independently pass through Njord's own Redis schema.

## Socket-facing layer

| Module | Role and state |
| --- | --- |
| [SocketConnection](../../Njord/app/server/Connection/SocketConnection.ts) | Typed wrapper over a socket. Tracks listener cleanup. `emit()` resolves after calling Socket.IO emit; it is not a client acknowledgement. `destroy()` removes tracked listeners and does not close the underlying socket. |
| [LobbyManager](../../Njord/app/server/LobbyManager/LobbyManager.ts) | Per-connection authenticated person ID and current lobby. Sends enter/exit/chat requests through `WorkerConnector`; filters Redis broadcasts by player or lobby. Lobby `0` is valid. |
| [GameManager](../../Njord/app/server/GameManager/GameManager.ts) | Per-connection person ID/current game ID; translates gameplay requests and egress actions between Socket.IO and Redis. This is a transport manager, distinct from the worker's `GameStateManager`. |
| [LiveGameConnection](../../Njord/app/server/GameManager/LiveGameConnection.ts) | Per-socket AI adapter. Binds commands to the authenticated person, subscribes to per-match output, forwards ready/presence/reactions, and resumes existing AI matches after authentication. |
| [WorkerConnector](../../Njord/app/server/WorkerConnector/WorkerConnector.ts) | One instance per socket-server child, shared across its connections. Writes ingress lists and wake-up notifications; subscribes to lobby/game egress; keeps a connected-player set. |

Authentication is intended to be `clientAuth -> Frey QuickAuthorize -> clientAuthResult -> enterLobby`. The server installs lobby listeners before authorization and silently returns from lobby handlers while no person ID is set. The client must preserve that ordering; a connected transport alone does not establish lobby membership.

## AI practice ownership and lifecycle

`withAi: true` matchmaking calls [createBotMatch](../../Njord/app/mocked_worker/basic_bot.ts). Redis `SET NX` reserves the human's `playerInGame` mapping, so competing consumers do not create multiple owners. The winning consumer creates a [BotMatch](../../Njord/app/mocked_worker/BotMatch.ts) containing three [BasicBotWorker](../../Njord/app/mocked_worker/BasicBotWorker.ts) instances. IDs `-1`, `-2`, and `-3` identify match-local participants; they are not Frey accounts or extra OS processes.

The owner subscribes to its Redis ingress before publishing `matchReady`. The socket adapter subscribes to output before delivering readiness to Skadi. Skadi processes the match, then sends `gameReady`; the owner deals only after that signal. The engine callback writes an outbox, and a serial command chain applies responses after each complete batch. Bots discard their exact drawn physical tile, pass every declaration opportunity, confirm round endings, and otherwise wait.

Human reactions carry a request ID checked against the owner's pending request and authenticated actor. Engine status remains on the server. Human output contains only that player's concealed hand, opponent hand lengths, and public table state. The existing generic egress envelope and callback routing are bypassed for AI matches.

The owner tracks socket IDs for multiple tabs. Started-session clocks continue
after the last human leaves; reconnect sends the current snapshot and pending
request without changing deadlines. A 30-second deadline only cleans up sessions
whose participants never complete initial readiness. Normal session completion
disconnects bots and deletes match metadata, game data, and human mappings.

Engine state and pending windows remain in the owning consumer's memory. Redis snapshots support inspection, not owner reconstruction. A worker crash can leave stale metadata and cannot currently resume an AI match. AI command/output pub/sub is transient, without durable replay or acknowledgements. See the [participant README](../../Njord/app/mocked_worker/README.md).

## Redis transport and persistence

The [Redis schema](../../Njord/app/util/redisSchema.ts) owns key builders and queue-envelope types. The [client wrapper](../../Njord/app/util/RedisClient.ts) opens three connections: ordinary commands, publishing, and subscribing. Values are JSON encoded, including hash fields and list entries. `CurrentState` is also serialized before being passed to the wrapper, so reading game state follows the existing wrapper-plus-state-deserializer convention.

Lobby and matchmaking ingress use `LPUSH` followed by `PUBLISH`; subscribed consumers compete using `RPOP`. The lists buffer payloads; pub/sub messages wake consumers. One callback pops one item rather than draining the backlog. Lobby/chat egress is direct pub/sub. Generic game egress writes a per-player list and publishes a notification. AI games instead use dedicated per-match pub/sub in both directions, with one engine owner. See the [shared context](Njord_Skadi_Working_Context.md) for keys and delivery implications.

Redis owns live state and the acknowledged-completion queue. `app/services/mimir/PantheonClient.ts` and `EventSessions.ts` implement completed event export; the older IMimirClient/GameLog sketches are unused. Only completed archives are durable in Mimir; live-owner recovery remains incomplete.

## Game and round engine

| Module | Responsibility |
| --- | --- |
| [CurrentState](../../Njord/app/worker/CurrentState.ts) | Serializable session state: players, ruleset, scores, round index, honba/riichi pot, and nested walls, hands, melds, discards, riichi/pao/ippatsu flags, and move counters. |
| [GameWorker](../../Njord/app/worker/GameWorker.ts) | Redis I/O, matchmaking, reaction collection, game-state loading/storing, disconnect bookkeeping, and engine factory calls. |
| [factory](../../Njord/app/worker/GameManager/factory.ts) | Creates a `GameStateManager` from stored state and a callback for outgoing actions. Tests can replace it with a factory/mock. |
| [GameStateManager](../../Njord/app/worker/GameManager/GameStateManager.ts) | Synchronous session/round progression, score/honba transitions, action requests, and per-player outgoing projections. |
| [RoundStateManager](../../Njord/app/worker/RoundStateManager/RoundStateManager.ts) | Wall/deal/draw/discard/meld operations, eligibility checks, furiten, pao, and scoring via `riichi-rs-node`. |
| [actionsPriority](../../Njord/app/worker/actionsPriority.ts) | Combines responses: ron first, then daiminkan, pon, chi, or pass. This is local engine policy, not proof of conformance with every external rules profile. |
| [Rulesets](../../Njord/app/rulesets/Rulesets.ts) | Local EMA, WRC, Tenhou, and Tenhou Tonpuusen presets. `_startNewGame()` currently selects Tenhou directly. These presets are separate from Mimir's event rules. |

Tile IDs represent physical copies `0..135`; [conversion helpers](../../Njord/app/util/tileIdConversions.ts) translate them into tile types and the scoring library's representation. Keep physical tile IDs, tile types, player IDs, seat indexes, and move indexes distinct.

Reaction requests include player-specific status; clients send back the request in `inResponseTo`. Generic `GameWorker` collects reactions using Redis hashes keyed by game and action type. AI `BotMatch` instead keeps uniquely numbered pending requests and response windows in memory, collecting three opponent responses for discards/kan and four confirmations at round end.

## Architecture assessment and source-verified gaps

The useful foundation is the separation between transport, asynchronous Redis coordination, and synchronous game/round logic. Factories and mocks make engine scenarios independently testable. The main risk is that those isolated tests are substantially further along than production orchestration.

| Area | Evidence and implication for further work |
| --- | --- |
| Authentication result | [runServer](../../Njord/app/server/index.ts) now rejects a fulfilled `false` from Frey authorization. A real successful login is covered by the AI browser test. |
| Command authority | AI commands use authenticated identity and server-owned numbered windows. Generic [GameManager](../../Njord/app/server/GameManager/GameManager.ts) still forwards payload `player` and `inResponseTo`; its worker reconstructs status from client-returned data. Full runtime legality validation for human meld variants remains follow-up work. |
| Egress envelope | [GameWorker.pushAction](../../Njord/app/worker/GameWorker.ts) stores `{ playerId, gameId, action }`, while [WorkerConnector.onGameEventReceived](../../Njord/app/server/WorkerConnector/WorkerConnector.ts) pops it as `EgressAction`. The decoded value still has the envelope, so the downstream `action.type` switch does not see the intended action. |
| Connection routing | `WorkerConnector` has one `_onActionReceived` callback; each authenticated `GameManager` overwrites it. Game subscriptions are also installed both on initial connection and in `listenForEvents()`. Fix per-player routing, subscription ownership, and multi-connection cleanup together. |
| Generic new-game startup | `_startNewGame()` stores empty state and publishes readiness without dealing through a registered startup handler. AI practice has its own wired ready/deal handshake; regular matchmaking is unchanged. |
| State restoration | `GameWorker` constructs an engine for incoming actions. `GameStateManager`'s constructor resets scores to starting points and does not restore its `roundState` manager. Separate new-session initialization from reconstruction. |
| State atomicity | `_storeGameData()` locks the final write, not the read-modify-write operation. Immediate reaction branches do not schedule that write; only branches assigning an asynchronous `promise` do. Test persistence after each action and competing reactions. |
| Locks and response keys | Counter locks have no lease/owner token. Matchmaking skips decrement when adding an already queued player or removing an absent player. Confirmation keys omit a move/window identifier. These are concurrency/retry risks, not a complete distributed lock design. |
| Generic presence and recovery | `pushStatusChange()` has no live server caller. Generic replacement/replay helpers remain unfinished, and lobby restoration writes string IDs where normal entry writes numbers. AI presence and pending-request recovery use the separate per-match path described above. |
| Consumers and failure recovery | Cluster exit handlers log without replacing children. Redis connections have no error listeners in the wrapper, and asynchronous startup errors are not caught by the surrounding synchronous `try`. Supervisor can see a live primary while children have died. |
| Bots/results | AI practice now creates three participants and cleans up its matches. Generic disconnected-human replacement and game-end result export remain incomplete. |

Egress routing, reconstruction, write atomicity, and counter-lock findings in this table concern the generic worker path. The AI owner avoids reconstruction on each move, but introduces the explicit process-lifetime limitation above. Preserve engine tests while extending either path.

## Validation and change ownership

Use [tasks.sh](../../Njord/tasks.sh), [Vitest configuration](../../Njord/vitest.config.ts), and the [root runner](../../bin/lib/tasks.sh): `./run lint Njord`, `./run test Njord`, and `./run task Njord build`. Build checks `tsconfig.build.json` and bundles both entry points with esbuild, including the active AI implementation. Tests and test doubles remain excluded from production.

The suite covers round/game scenarios, worker orchestration with doubles, lobby handling, priority, and utilities. [BotMatch tests](../../Njord/app/mocked_worker/BotMatch.test.ts) exercise the real engine, exhaustive-round progression, request rejection, and 30-second reconnect cleanup. [BasicBotWorker tests](../../Njord/app/mocked_worker/BasicBotWorker.test.ts) cover drawn-tile identity and passing declarations. Fenrir's [AI case](../../Fenrir/tests/skadi-ai.spec.ts) verifies real login, a dealt table, three complete turns, an exhaustive round and next deal, rendering, and reload recovery. Generic multiplayer routing and advanced human declarations are outside that browser case. `Njord/test.ts` remains a scratch script outside the suite.

For transport changes, test both Njord and Skadi. For runner/container changes, follow the [port reference](Pantheon_Service_Ports.md) and run `./run infra-test`; verify the actual consumers as well as HTTP readiness. Never use a cache flush or database reset to diagnose a missing message.

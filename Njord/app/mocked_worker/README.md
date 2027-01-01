## AI practice participants

`createBotMatch()` handles AI matchmaking from `GameWorker`. It reserves
`playerInGame(human)` with Redis `SET NX`, creates one `BotMatch`, and publishes
readiness after subscribing to the match's ingress channel. Regular matchmaking
does not use this path.

`BotMatch` runs inside the winning game consumer and extends the shared `LiveMatch`
owner of a single real `GameStateManager`. Its three independent `RustBotWorker` instances use IDs
`-1`, `-2`, and `-3`, scoped to this match. They have no sockets, Frey accounts,
or separate processes; each receives its own engine projection.

### Behavior and ordering

- Bots use the Rust/WASM library in `app/players/RustBotWorker.ts` to choose legal
  discards, riichi, chi/pon/kans and wins. The owner supplies only that player's
  hand and public information, including physical dora indicators and rule settings.
- Each participant retains its own explicit policy context; a new hand resets it.
- Ordinary practice chooses one-draw lookahead for Novice, Rookie and guest humans,
  or two-draw lookahead for Advanced and higher ranks, using the same rank boundary
  as the common-lobby pools. The winning reservation loads the gaming rank from
  Mimir once before constructing the bots; rejoining an existing session reuses
  its policy. Other settings and character-challenge policies keep the AI defaults.
- `BasicBotWorker` remains the simple drawn-tile-discard/pass implementation for
  replacement participants. Explicit AI matchmaking selects the Rust implementation.
- At round end they confirm. Other notifications never trigger a turn.
- A serial command chain and an engine outbox prevent overlapping or reentrant turns.
- The owner retains authoritative pending requests with monotonic request IDs;
  stale, duplicate, wrong-actor, and out-of-turn human reactions are ignored.

The socket server subscribes through `LiveGameConnection` before sending `matchReady`.
Skadi installs the match state and sends `gameReady`; only then does the engine deal.
Snapshots contain the human hand, opponent hand lengths, and public table data.

### Presence and recovery

The owner tracks socket connection IDs, including multiple tabs. After the last
human connection leaves, AI practice allows 30 seconds to reconnect before closing
the session and releasing its reservation. Additional disconnect notifications do
not extend that deadline. A reconnect cancels it; a later departure gets a fresh
30 seconds. During that window, server clocks still pass unanswered calls, discard
on expired turns and confirm expired round results. `gameReady` restores the current
snapshot and pending request without resetting the clock or reserve. A 30-second
startup deadline prevents matches from remaining undealt when participants never
become ready. Normal session completion disconnects the bots, unsubscribes the
owner, and removes metadata, game state, and the human's match mapping.

The engine and pending windows live in the owning consumer's memory. Redis stores
serialized game state for inspection, but worker-crash recovery and durable command
replay are not implemented; an unexpected owner exit can leave stale match metadata.
The generic disconnected-human replacement queues remain separate unfinished work.

### Validation

`./run test Njord` covers real WASM decisions, added-kan conversion, per-bot context,
the independent basic policy, turn ordering, stale commands, a complete seeded session,
and decision deadlines across reconnects. See the service README for timing defaults
and recorded review questions.
Fenrir's `skadi-ai.spec.ts` covers real login, matchmaking, bot turns, rendering,
and reload recovery through the running services. `BotMatch.test.ts` checks the
absence deadline at 29,999 and 30,000 milliseconds with fake time, reservation
cleanup and creation of a fresh match for the same player. This keeps the exact
server deadline out of the browser suite's real-time waits.

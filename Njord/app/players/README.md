# Automated player policy

This folder contains player decisions independently of Redis, Socket.IO, the game
owner, and Skadi. It uses the existing riichi-rs-node dependency.

strategy.ts accepts only a player's concealed hand, public tiles, public melds,
seat/round winds, and server-offered actions. rankDiscards evaluates every physical
discard, minimizes shanten first, then maximizes uke-ire (remaining copies of
improving tile types after subtracting known physical tiles). Ties retain red fives,
then use physical tile ID for reproducibility. The library accepts one-based tiles
but returns zero-based hairi types.

Closed hands pursue riichi. The policy takes legal wins, declares available closed
kans before riichi, and calls chi/pon only when shanten improves and the opened hand
has a concrete yakuhai or all-simples route. It passes speculative calls and does
not implement defensive folding, opponent modeling, or a professional bot's full
range of yaku. Final win legality and yaku come from Njord's scorer.

ThoughtfulPlayer holds an individual player's projection. The browser integration
fixture calls the same pure strategy with each browser's own public snapshot;
it never supplies opponents' concealed hands. It remains an independent lightweight
policy used by the multiplayer browser fixture.

AI practice and common-lobby pool games select `RustBotWorker`, backed by the local
`rs-mahjong-bot-node` WASM package. `BotWorker` is the common participant interface;
`BotSnapshot` contains one concealed hand and public state, never wall contents or
opponents' concealed hands. `RustBotWorker` translates offered actions through the
local `rustBotAdapter.ts` adapter, carries context separately per participant and resets it on
`egress_handReady`. Added kans include Njord's required `upgradeTileId`; furiten
ron offers are excluded before the policy runs. The owner checks bot reactions
against the same authoritative response windows as human reactions.
Post-call context is committed only after the engine confirms that bot's meld,
so a competing call cannot leave behind a simulated discard plan.

The original `BasicBotWorker` remains available for replacement players and is not
selected by AI matchmaking. See the service README for the temporary local-package
dependency and container setup.

`botPool.ts` validates the server roster and per-player policy/delay settings. Each
Rust worker passes its own settings to the stateless package and retains a separate
context. The common-lobby coordinator leases configured identities without creating
Frey accounts. See `../../config/bot-pool.json` and the service README.
Profiles select the `beginner` or `regular` pool. Their default lookahead is one
or two draws respectively; the bundled roster has thirty beginner and fifteen regular profiles
with varied defence, danger thresholds and response delays. The coordinator uses
the queued humans' authoritative gaming ranks, with beginner bots for mixed tables
that include Novice, Rookie or guest players. A busy pool never borrows profiles
from the other tier.

## Rust policy adapter

`rustBotAdapter.ts` owns `fromNjord`, `toNjordReaction` and the Njord snapshot,
request, status and reaction types. The library exports only its common mahjong
request/decision schema and `decide`/`decideJson`; engine-specific conversion belongs
here. Supply an authoritative snapshot after the draw or accepted meld and answer
through the normal engine request window. Keep engine win/kan/call legality checks.

The adapter maps player IDs to the library's fixed four-seat array, preserves physical
tile choices and supplies Pantheon's red fives (`19,55,91`). Njord's `indicators`
contains one-based dora values from `getIndicators()`, so the adapter reverses the
cycle to obtain zero-based indicator types. `options.doraIndicatorTiles` adds exact
physical indicators for visible red-dora accounting.

`options.publicPlayers` can enrich the snapshot with chronological public discards
(`turn`, `tsumogiri`, `riichi`), riichi announcement turns, ippatsu and known safe tile
types, including temporary furiten safety. The snapshot alone lacks some of that
history, reducing post-riichi safety and discard-pattern information. The adapter
never infers concealed opponent tiles. Policy settings and context belong to each
worker; pass the returned context into later requests and reset it at every deal.

## Assumptions and questions retained for follow-up

- A complete session means the current Tenhou hanchan rules, including repeats and
  additional rounds. No event ruleset mapping or Mimir result export is introduced.
- Deterministic opening deals supplement the naturally shuffled full-session test,
  because one seed cannot reliably exercise every declaration.
- Is Tenhou hanchan the desired default for regular multiplayer, or should the lobby
  select rulesets/session length?
- What behavior should a running session use after a game-consumer process crashes?
  The current serial owner supports socket reconnects while its process survives;
  durable owner recovery is a separate feature.

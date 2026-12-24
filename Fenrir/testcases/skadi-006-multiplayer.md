# SKADI-006–010: Four-player sessions and declarations

Run ./Skadi/tests/multiplayer.sh from the repository root with the development
stack and Fenrir ready. All application/browser commands execute in containers.

Four independent Skadi browser contexts authenticate with fixture Frey data and
join production matchmaking through real Socket.IO and namespaced real Redis.
The match uses the actual Njord game/round engine. Deterministic deals ensure call
and outcome coverage; the complete-session case uses a seeded shuffled wall.

Verify:

- All four connect, receive one match ID, retain their own seat and concealed hand,
  and start only after everyone is ready.
- Three chi sequences appear and each can be selected; all offered physical tiles
  reach the server intact.
- Pon, daiminkan, ankan and shominkan display the correct tiles at the calling
  player's right corner. Kans offer exactly one replacement draw.
- Riichi rotates its actual discard; ron/tsumo require a scoring yaku and all
  players can confirm the resulting round.
- A full scored session finishes with final data and conserved points.
- Exhaustive draw finishes without a win and rivers use six/six/overflow rows,
  including more than six tiles on the third row.

Inspect Fenrir/test-results and the unique tmp/njord_multiplayer_fixture.*.log
on failure. Production builds must omit the multiplayer harness and fixture API.

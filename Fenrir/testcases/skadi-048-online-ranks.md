# SKADI-048: Persistent online ratings and rank badges

Run the rank badge case with
`./run task Fenrir run skadi-scene.spec.ts --grep SKADI-048 --project=chromium --workers=1 --retries=0`.
Verify each rank's one-to-six stars, text fitting in the enlarged badge, accessible
rank names and the captured Grandmaster image.

Run `./Skadi/tests/multiplayer.sh --grep SKADI-048` after applying Frey's
`20261123-online-ratings` and `20261124-online-coins` migrations. This creates four ordinary Frey accounts,
verifies zero/Novice, completes a seeded common-lobby session through the real
engine and Redis, persists it through the authenticated production Twirp client,
then reads all four ratings back through Frey's public API. Check the exact
score/place formula and Novice loss protection. Each player's authenticated account
must also reflect 3,000 initial coins, the score delta, and the first-place coin bonus.

Frey's database tests cover fractional points, every promotion/demotion boundary,
Rookie loss protection below 300, duplicate and conflicting sessions, concurrent
completions, fresh DB/cache connections, authorization and transaction rollback.
Njord tests exclude events, AI and incomplete sessions and verify completion retry
identity. Skadi tests verify authoritative rank updates and profile cache merging.

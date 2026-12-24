# SKADI-080: automatic declaration effects

Run `./run task Fenrir run skadi-customization.spec.ts skadi-zen.spec.ts --project=chromium --workers=1 --retries=0`
with the development Skadi and Fenrir containers available.

Settings → Customization must still offer tile backs and riichi sticks. Select
Jade geometry and Jade fish, verify persistence and physical stick-slot clearance.
Riichi effects and Win effects tabs must be absent.

Human Riichi automatically plays Moonlight tide; bot Riichi plays Astral seal.
Trigger all four seats and check cleanup after each declaration. Human Ron and
Tsumo play Aurora veil; bot wins play Gravity well. The win cases check physical
discard/drawn-tile anchors, the 3½ tile footprint, cleanup and duplicate suppression.
Legacy saved effect preferences, including Disabled, must have no effect on these
defaults. Browser captures are saved under `test-results/default-*.png`.

Zen mode must suppress every declaration effect without removing saved tile backs
or sticks. Client unit tests additionally check cancellation of an active win,
guest identity and tournament bots with ordinary player IDs. Spectator projection
retains the authoritative bot list for all viewing seats.

The `Skadi customization` multiplayer case, run through
`bash Skadi/tests/multiplayer.sh --grep 'Skadi customization'`, verifies shared
sticks, local-only backs, automatic human Aurora veil and reconnect suppression
across four real browser contexts and Redis. There are no effect-preview baselines.

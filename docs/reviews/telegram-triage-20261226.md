# Telegram triage resolution — 26 December 2026

The supplied structured issue list and screenshot index were treated as evidence.
The archive’s proposals did not authorize product-rule changes on their own.
No raw chat export, participant identifiers or screenshots are copied into this repository.

## Fixes

Each issue has its own commit. References below are local Git commit IDs.

| ID | Commit | Result |
| --- | --- | --- |
| SK-01 | `d904575de` | Render authoritative settled coin/RP changes for filler-bot tables; do not infer eligibility from player IDs. |
| SK-02 | `8ce64d464`, `52ffa0288` | Match-worker-owned automation patches synchronize player connections and reconnect snapshots; serialized automatic passing removes competing call windows. Preserve the first connection’s saved draw/discard preference and retain local controls when talking to an older server. |
| SK-03 | `bb2668efb` | Hide auto-passed call countdowns while preserving turn and Ron timers. |
| SK-04 | `a1dccd1fc` | Use the public tsumogiri flag for concealed opponents’ live discard origins and move the drawn tile into a vacated hand slot. |
| SK-05 | `30106b5d4`, `cdb69375c` | Give call controls their own right-side column, retain 64-pixel logical hit targets, and widen/clamp wait cards, including Russian labels and 13-way waits. |
| SK-06 | `afd9256d0` | Highlight the actual offered river tile; clear it when the decision ends or on recovery/results. |
| SK-07 | `f4078a956` | Keep reactions over their owners’ avatars, outside the rivers, with cached artwork and bounded playback. |
| SK-08 | `83bb92d28` | Hide table-only furiten during hand/session results. |
| SK-09 | `f5612693c` | Show prospective Riichi instead of No yaku while selecting a riichi discard; preserve damaten legality and authoritative scoring. |
| SK-10 | `7dcc44a63` | Animate current-hand and carried riichi deposits together and show points on both result pages. Preserve honba and settlement totals. |
| SK-11 | `f67fe271c` | Separate replay transport controls from the final-results return button. |
| SK-12 | `2bd733181` | Expose exhausted nickname reads, recover on a later successful refresh, and reject In cstale account responses. Earlier bounded retries and nickname setup already existed. |
| SK-13 | `6144d2de2`, `9d411f8db` | Explain full East-only challenge victory, decline/forfeit consequences and resumability; require confirmation for an explicit forfeit. |
| SK-14 | `2d2a833cb` | Derive navigation badges from authoritative unclaimed achievements; refresh the profile when returning and update after claims. |
| SK-15 | `114b859e7` | Show the existing crystal balance in the main menu/lobby, preserving Zen behavior. |
| SK-16 | `d9b91f304` | Show a spectator-link caption and copy result; label profile stars as rank. |
| SK-17 | `20d348618`, `4c83838f3` | Enforce a player-level 2,200 ms reaction cooldown across connections and disable/dim the native picker during cooldown. |
| SK-18 | `b7514db0b` | Skip declaration backdrop captures in Zen while retaining titles and voices. |
| SK-19 | `a7b3fd597` | Use localized achievement titles, translate unlocked status and route remaining-tile counts through plural-aware translation. |
| SK-20 | `01da09530` | Read-only common-lobby rules view supplied by the same Njord ruleset used by the engine, with localized labels. |
| ADMIN-01 | `328ea787f` | Move player 1 to table 2 in the second sample session, including sanma; document table numbering and the separate wind policy. |
| ADMIN-02 | `91c827a02` | Supply a validated 20-player/five-session template: every player once/session, all five tables, no repeated opponents, every prescribed wind once or twice. |
| BACKLOG-01 | `ce50e8057`, `9eb430343` | Allow server-authorized cancellation only in the common lobby against three bots before the first hand finishes. Cancel without settlement and release reservations/bot work. |

## Existing fixes checked before changes

SK-12 already had bounded read retries (`546153bae`), the Forseti profile tabs and
Little Sparrow nickname label (`edfe641cd`), and the embedded nickname editor.
`Common/httpRetry.ts` retries eligible reads with 50–6,400 ms exponential delays,
up to eight retries, while treating explicit aborts and non-transient errors as
final. The remaining initial nickname-error suppression was fixed separately.
No general cookie/authentication defect was established by the export.

SK-01’s worker already waits for authoritative settlement and retries persistence.
Its display bug came from guessing eligibility using ID ranges. The fix consumes
the settled result and does not issue another wallet credit.

SK-04 already carried the authoritative tsumogiri flag through the socket and
reducer. The native live renderer’s concealed-tile animation needed the fix.

SK-17 already had a 250 ms worker throttle. This was insufficient for 2,200 ms
sticker playback; it was not an unlimited server queue. The bounded per-player
renderer and the existing post-game restrictions remain in use.

## Investigations

| ID | Finding | Remaining evidence needed |
| --- | --- | --- |
| INV-01 | No reproducible audio-scheduling fault established. Draw/discard sounds follow the native landing schedule; declarations use the existing action cue path. Bluetooth output latency cannot be isolated from the export. | Compare the same action with built-in/wired and Bluetooth output, recording device/browser versions and an audiovisual capture. |
| INV-02 | The MacBook/Yandex FPS report lacks hardware, browser version and a trace that reproduces the reported behavior. Repository tests are not proof about that device. Existing trace findings are documented in the Skadi performance knowledge base. | An affected-device trace with hardware/browser versions, viewport, cold/warm state and a reproducible session. |
| INV-03 | Intentional behavior: loading art is considered after one second and only below 70% progress; fast/warm loads stay plain. The source matches the performance guide. | No repair justified; do not add artificial loading delays or eager optional downloads. |
| INV-04 | Intentional variety: `poolBotForMatch` chooses a session identity once, with a 70% NoName/default-character branch and other character choices. Profiles travel with snapshots/replays; existing bot-pool tests cover selection. | No identity mismatch established. |

INV-01 and INV-02 remain unconfirmed investigations, not claimed fixes.

## Product decisions

- BACKLOG-01 uses the user’s explicit policy: three bot opponents, before the first hand finishes. Mixed/human tables, events and character challenges do not gain ranked cancellation. The cutoff includes an abortive first hand and dealer repeats.
- BACKLOG-02’s alternative bot-takeover/requeue-lock policy was not selected.
- BACKLOG-06 economy values remain unchanged at the user’s request.
- BACKLOG-03, BACKLOG-04, BACKLOG-05 and BACKLOG-07 were explicitly excluded by the user.
- ADMIN-02 is provided as five complete tournament sessions, with that interpretation stated next to the template. It is not described as five hands.

## Validation

Validation runs through the root runner in development containers. Focused native
and browser regressions cover the affected presentation states. The two-window
check uses the isolated Redis/Socket.IO multiplayer fixture, including reload and
player isolation. The seating template was passed through Mimir’s actual parser
and checked for table, opponent, wind and participant guarantees.

The completed checks were:

- `./run lint`: all repository service lint, formatting and type checks passed. Subsequent changes were rechecked with the affected Skadi, Njord and Fenrir checks.
- `./run test Skadi`: seven Node checks and 107 native tests passed; the existing replay-reference test remains opt-in/ignored. Rust formatting and Wasm clippy passed. Development Wasm/Vite builds completed.
- `./run test Njord`: 616 tests passed, including automation handoff, reaction cooldown, cancellation cutoff and authoritative lobby rules.
- `./run test Forseti`: 456 tests passed.
- The combined presentation regressions passed 14 cases; its newly added cooldown case exposed missing disabled-button semantics, which were corrected and passed on rerun. The cancellation/watch-link geometry case passed too: 16 distinct cases across the final targeted commands.
- The isolated Redis/Socket.IO two-window automation flow passed after the final preference-preservation change.
- The character-challenge integration flow passed through reconnect, confirmation, forfeit and the five-crystal consolation, with no ratings or coin settlement.
- Earlier focused replay-toolbar and Zen-backdrop regressions passed. The full repository end-to-end suite was not run.
- All seven Skadi gettext catalogues pass `msgfmt --check` (existing missing translator/team header warnings only). All previous compiled translations and metadata match the branch base; each locale has 28 nonempty additions. Forseti received no new translatable UI text in this batch.

The seating template and its guarantees are available in
[Forseti/examples](../../Forseti/examples/README.md).

Njord and Skadi’s updated socket contracts should be deployed together.

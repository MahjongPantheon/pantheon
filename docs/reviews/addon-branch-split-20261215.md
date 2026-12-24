# Public base and private add-on split — 15 December 2026

The public branch `codex/public-add-on-base` starts at `public/master` (`bd3b39db`)
and adds shared contracts, Frey/Mimir support and opt-in Forseti/Sigrun controls in
`9443c8dd`. It contains no Njord/Skadi implementation, assets, standalone service
configuration, game-only fixtures or game browser tests. It was pushed only to
`public`; no pull request was created.

Local `experimental-gs` was rebased onto that public commit. Mixed original commits
were split so their private paths were replayed while shared changes were inherited
from the public ancestor. Private service configuration was restored separately,
retaining the public rollout flag and runtime configuration notification. Before
compatibility fixes, all 1,320 private source/asset paths matched the original
`2307aa23` blobs. The safety branch
`codex/experimental-gs-before-addon-split-20261215` retains that original head.
The private branch is intentionally left unpushed.

## Rollout and protocol compatibility

`VITE_ENABLE_PANTHEON_ADDON=false` is the default in all environment templates and
in code. The exact string `true` enables the optional controls. Follow the
[public rollout guide](../technical/optional-online-addon.md) when configuring
`Env/.env.production`, frontend image runtime configuration and Sigrun SSR.

The private deployment supplies the game URLs from its extended environment
configuration. Its browser journeys opt in explicitly through
`Fenrir/tests/utils/addon-test.ts`, including login frames and additional player
contexts. Ordinary public browser tests retain the default-off environment.

The upstream protobuf field 47, `allow_triple_ron_with_abortives`, was preserved.
The private `with_akadora` field moved to 51 to avoid that collision; the generated
clients were rebuilt from the protocol sources. Build the private services and
clients from the rebased tree together. New upstream referee notes, seating
correction and abortive-draw behavior remain in the public ancestor.

## Validation and fixes uncovered by the full browser run

Both branch variants passed root container lint, unit and infrastructure checks.
The rebased twelve service suites passed 4,351 tests, with 12 existing skips;
infrastructure passed 80 tests with one existing skip. After the private fixes,
Skadi's expanded 976 tests and focused Skadi/Fenrir lint, format and type checks
passed again, bringing the validated unit total to 4,352.
The production Skadi PWA checks passed all three install, offline and media-cache
scenarios. Both frontend image builds were checked for runtime flag delivery;
Sigrun's server build receives the same flag before rendering. Its separate
production SSR/PWA check passed online reload and offline navigation without
hydration errors.

Twelve default-off baseline/candidate views matched `public/master` exactly across
mobile, tablet and desktop layouts. The browser rollout case also checks late
configuration without losing an edited event draft. Full local-session,
two-table tournament, online-tournament and real four-player flows passed.

The broad private browser run exposed expectations that predated shop-based
customization, localized unnamed-player labels, updated biographies, automatic
replay draws, portrait framing and load-time avatar preparation. Those checks are
aligned with the current interface while retaining their behavior assertions.
All 40 updated visual baselines were reviewed as expected/actual pairs; comparison
thresholds are unchanged. Score comparisons and the dense 18-yaku layout also
passed a subsequent run with snapshot updates disabled.

The 245 non-fixture Chromium cases passed across broad and focused runs. The
isolated 39-case multiplayer run passed 34 cases initially; its five failures
passed after correcting stale assertions and fixture contention. The corrected
rerun also retained the fourth priority-choice scenario. It covers the real
Redis/socket paths, complete scored sessions, spectator delays and recovery,
event permissions, saved rules/history, wallet rewards and shared customizations.
The three isolated character-challenge cases passed separately.
The funded shop fixture passed real purchases, balance changes, equipped-item
persistence, background rotation and the fallback loader image. Together with the
production PWA runs, all 292 Chromium cases have passing results across these
validation iterations.

Priority-choice checks now read the active GPU title-atlas uniforms instead of
removed per-action GUI controls. The spectator waiting case pauses its four
offscreen player canvases during spectator startup, preserving its real 30-second
server delay. Accounts without eligible events must have a disabled Event lobbies
button; directly entering an unauthorized event still verifies server denial.

Small source fixes were identified: give yaku lists an inset so fixed physical
borders do not create a scrollbar when the logical GUI shrinks, and explicitly
display the replay gallery's loading texture. Loading callbacks safely ignore a
disposed texture layer, covered by a new lifecycle test. The native multiplayer
harness dismisses its bootstrap once its lobby controls are ready, since its game
canvas does not exist until joining. The development optimizer also
prepares the inspector's shared EngineStore dependency at startup, avoiding stale
URLs when the inspector is first opened. Resource and rendering invariants remain
in the [performance knowledge base](../../.codex/knowledge_base/Skadi_Performance.md).

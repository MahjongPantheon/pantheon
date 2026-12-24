# Skadi performance iteration — 14 December 2026

The main finding was repeated rasterization and full texture uploads during menu
portrait motion. Background, portrait and controls shared one GUI texture. Moving
or fading the portrait therefore laid out and repainted the controls and uploaded
the entire interface repeatedly.

## Measurement

Chromium with SwiftShader, 960 × 720, device scale 1, development server. Each
scenario has three ten-second V8 CPU captures and frame recordings. Selector
captures alternate two already decoded portraits once per second; downloads are
excluded. Baseline source is `5177c7f6`, with the menu profiling mode applied.
Numbers below are medians of the three capture summaries.

| Scenario / measure | Before | After |
| --- | ---: | ---: |
| Selector frame CPU p95 | 12.8 ms | 0.4 ms |
| Selector GUI repaints per ten seconds | 216 | 10 |
| Selector control layout calls per ten seconds | 46,438 | 12,860 |
| Selector sampled `texImage2D` CPU per ten seconds | 1,868 ms | 87 ms |
| Opening table frame CPU p50 / p95 | 1.6 / 2.5 ms | 1.6 / 3.0 ms |
| Crowded table frame CPU p50 / p95 | 2.1 / 4.3 ms | 2.2 / 3.6 ms |
| Opening / crowded maximum draw calls | 47 / 61 | 47 / 61 |

Menu repaints fell by about 95%, sampled texture-upload work by about 95%, and
frame CPU p95 by about 97%. Artwork now costs two additional composition draws
while visible. The static background and current portrait each own one cached
texture, updated when artwork, framing, effects or viewport dimensions change.
Animation changes the layer transform and opacity without dirtying the controls.
Canvas inspection reports the same visual bounds as the composed layer.

The table captures show no clear overall frame-time improvement. Selector frame-gap
p95 was 22.6 ms before and 23.3 ms after; individual captures retain scheduling and
software-rendering outliers. These results establish a reduction in CPU/upload
work, not a hardware-GPU frame-rate guarantee or elimination of every long frame.

## Other findings addressed

- Cached menu artwork and declaration cut-ins share the same tested screen-to-layer
  transform, including cancellation of the layer shader's UV transform.
- Physical tile visibility uses the retained mesh parts instead of allocating and
  walking descendant mesh lists each frame. Unchanged dora state is skipped.
- Removed an unused global texture list that appended 34 references per scene and
  was never read. Scene-owned materials retain the textures they actually use.
- The render surface owns canvas resizing. Application, replay and watch state
  updates no longer call engine resize again when no viewport change occurred.
- Locked gameplay frames avoid rebuilding and serializing browser navigation.
  The application also reuses the orientation established by its resize/update flow.

## Reproduction and validation

```sh
./run task Fenrir profile-skadi review-opening initial-deal
./run task Fenrir profile-skadi review-late late-round
./run task Fenrir profile-skadi review-menu menu
./run test Skadi
./run lint Skadi Fenrir
bash Skadi/tests/pwa.sh
```

Raw local recordings are in `Fenrir/profiles.local/night-before-{opening,late,menu}`
and `Fenrir/profiles.local/night-final-{opening,late,menu}`. These ignored directories
contain CPU profiles, `frames.json` and screenshots; captures should be repeated
on the affected hardware when assessing presentation latency.

Validation passed 951 Skadi unit tests and the container lint/type checks. Chromium
checks cover cached-artwork redraw budgets, header transitions, menu/account flow,
portrait inspection and resizing, gaming profile artwork, live tile batching and
hover, declaration rendering, and replay loading. The production PWA still installs,
opens its cached shell offline, and starts an online game.

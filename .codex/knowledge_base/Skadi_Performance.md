# Skadi performance knowledge — 18 December 2026

The canonical client is now the self-contained Rust/Wasm project in `Skadi`,
served at `skadi.pantheon.local`. The Babylon implementation and comparison
service have been retired; their source remains in Git history at `2d4cf926`.
Historical measurements below describe that renderer. The preparation/cache/Zen
rules still apply to the Rust client. Use `./run lint Skadi`, `./run test Skadi` and the browser suites in
`Skadi/tests` for the canonical implementation; see its current README.

Consult this document before changing rendering, startup resources, artwork or the PWA.
The current implementation is authoritative; measurements below describe particular captures,
not universal frame-rate guarantees. See [architecture](Skadi_Architecture.md),
[service ports](Pantheon_Service_Ports.md), [14 December review](../../docs/reviews/skadi-performance-20261214.md)
and [rasterization audit](../../docs/reviews/skadi-rasterization.md).

## Trace findings and interpretation

| Capture | Evidence | Consequence |
| --- | --- | --- |
| `Trace-20261215T025845.json.gz` | Selector entry includes approximately 139 ms and 129 ms tasks. Ordinary SVG icons create fragment-measuring iframes; GUI upload also triggers deferred AVIF decoding. Approximately 1.4 seconds belongs to profiler startup. | Patch Babylon's ordinary SVG path; prepare avatar pixels before selector use. Exclude profiler-start overhead from app conclusions. |
| `Trace-20261215T032556.json.gz` | About 4.66 seconds of cold Vite startup. A 532 ms task includes module/debugger work and a 205 ms mounting microtask. Separately, sampled avatar `transferToImageBitmap` preparation totals approximately 205 ms across startup callbacks. `RenderSurface.setMode` spends about 44 ms resizing. | Avatar completion callbacks need bounded, yielding pixel preparation; do not mistake their aggregate CPU for a single task. Apply viewport CSS before engine creation/resizing and avoid a second resize through the hardware-scaling setter. |
| Same capture | Loading-background frames include approximately 104 ms and 92 ms tasks: `texImage2D` takes about 99 ms; canvas `restore` about 82 ms. Nested `Decode LazyPixelRef` work is about 62 ms and 78 ms. | GUI background crop/alpha animation repaints and uploads the whole interface. Prepare textures before display; pan, blend and shade with GPU uniforms. |
| Same capture | A separate 664 ms task is `CpuProfiler::StartProfiling`. Most network requests are Vite modules. After startup, average rAF callback CPU is about 2.5 ms, while presentation still misses deadlines on a 120 Hz display. | Do not attribute every dropped-frame marker to app JavaScript or claim these fixes guarantee 120 FPS. Check GPU/presentation and dev-tool overhead independently. |
| `Trace-20261218T024828.json.gz` | The capture starts mid-game. Its initial pointer callback contains 1,745 ms in `CpuProfiler::StartProfiling`. After that pause, 209 rAF callbacks have median 5.49 ms, p95 11.24 ms and maximum 17.50 ms against a 120 Hz display. Active-mesh evaluation and transparent mesh submission dominate sampled app rendering. A separate renderer also submits one 50 ms GPU task. | Exclude recording startup from game work. Consolidate different tile faces, not just identical values; keep profiler/scheduling/GPU contention separate from app CPU. The capture does not establish a leak or compare the first 15–20 moves with later play. |
| `Trace-20261218T030438.json.gz` | At 2–18 seconds, rAF wall time has median 3.55 ms and p95 7.11 ms. At 23–29 seconds it rises to 8.97/19.42 ms, with a 57.72 ms median frame gap, then falls again after 30 seconds. A 21.11 ms callback at 26.20 seconds samples about 5.2 ms in `DeepCopier.DeepCopy` beneath tile fade mesh cloning. Another renderer's GPU-process task spans 115 ms near 24.50 seconds (less than 3 ms of thread CPU). Profiler startup adds 621 ms at the beginning. | Remove deep mesh cloning from fade startup. The broad temporary slowdown and other-renderer GPU stalls also require scheduling/contention to remain separate from app CPU; the capture does not prove a steadily growing leak or a single app-only cause. |
| `Trace-20261218T035003.json.gz` | Excluding 1,634 ms of profiler startup, rAF callbacks have median 12.36 ms and maximum 33.99 ms. GPU tasks belonging to Skadi's renderer span 153–280 ms, mostly with only 2–3 ms of GPU-process thread CPU. Reported GPU memory alternates around 725–767 MiB; this alone does not establish a leak. Screenshots show Ron followed by a winning-tile effect. Sampled effect geometry generation totals about 96 ms, with a separate 64 ms major GC. Deep mesh cloning is absent. | This capture contains Skadi GPU stalls, not just another renderer's contention. Remove full-backdrop uploads from avatar scale/fade animation and reuse CPU effect vertex storage; retain GPU wait, app CPU and profiler overhead as separate evidence. |

Chrome frame-pipeline entries can include forked/backfilled representations. Do not sum those
rows as unique lost frames. Match task timestamps, native decode/upload events, main-thread
stacks, compositor/GPU work and screenshots. Nested durations are not additive, and sampled
CPU aggregates are not individual tasks. Profile chunks can contain negative timestamp
adjustments; use direct trace spans when identifying concrete task boundaries. Metadata timestamps can be zero: use the profile
interval or the renderer's actual timestamps, not the global minimum. At 120 Hz the deadline
is 8.33 ms, at 60 Hz 16.67 ms; a task below the 50 ms long-task threshold can still miss frames.

## Resource and rasterization rules

- Red-five dots and their pale outlines prepare once in the shared atlas, in
  suit-specific empty space. Use the same pixels for table tiles and miniatures;
  ordinary dora have no corner mark or optional full-face gold tint.
  Tile numbers/letters overlay the original, unscaled artwork in larger dark
  type with a white outline; changing labels must never move the main glyph.
  Selection/wait/meld tints and dimming use the same color transform for the
  plastic front, main artwork and annotations; never recolor or upload the atlas
  in response to a highlight. Locked and tsumogiri faces keep a lighter dim.

- Round payment placements use a cached four-label atlas keyed by display density.
  After score redistribution, reveal ranks #1 through #4 with 100 ms GPU opacity
  fades and 500 ms pauses. Playback must not repaint the interface or upload the
  labels again; reduced motion and confirmed results show all ranks immediately.

- Control help uses a separate foreground texture above seasonal particles and
  click ripples. Cache one full-width, 48-logical-pixel-high band by label,
  placement and density; do not upload it during unchanged playback. Popups must
  never add snow/petal collision surfaces. The Help popups preference defaults to
  enabled and controls both hover and touch-hold explanations.
  Center caption text and animate appearance/disappearance with 100 ms GPU opacity
  fades, retaining the outgoing texture until the final clear frame. Reduced
  motion applies the final visibility immediately; fade playback must not repaint
  the popup or the interface.

- Screen and modal overlay crossfades blend cached interface textures on the GPU
  for 200 ms.
  Button states, tabs and item selection never start a crossfade; interaction
  stops an unfinished interface fade so control feedback remains immediate.
  Capture an interrupted blend once into a temporary framebuffer, then reuse it.
  Do not repaint or upload the UI canvas to advance the fade; resize and reduced
  motion use the final state immediately. Keep the two retained textures bounded.

- One `RenderSurface`, engine, WebGL canvas and frame loop persist through menus and games.
  The surface owns resize observation. State updates and page navigation must not resize
  again. `setHardwareScalingLevel()` already calls `resize()` in Babylon 9.37.1.
- Normal startup prepares the logo, café, interface font and all 37 standard/bond/bot avatars.
  Avatar downloads stay parallel; synchronous pixel jobs run individually with browser-task
  yields. Retain the prepared ImageBitmaps in `ImageAssets`, share them through Babylon's
  source cache and close them on disposal. Recheck generation after every await/queued job.
- `HTMLImageElement.decode()` alone did not prevent native AVIF decoding in the first GUI
  upload. Explicit CPU rasterization pins small avatar pixels during preparation. Do not
  reintroduce encoded avatar draws in HUD/selector controls. Older browsers retain a fallback.
- The pinned `@babylonjs/gui` patch measures SVG fragments only when the URL contains `#`.
  Whole SVG icons, including query URLs and uppercase extensions, must not create iframes.
  Actual fragment loading retains Babylon's sanitization and sandbox.
- Full portraits, page art, game fonts/models/audio and customizations load when needed.
  Match preparation waits for seat profiles before choosing portraits/voices; game, watch
  and replay must finish their required preparation before showing/playing those resources.
- Interface navigation keeps the current page visible; it does not open a global loader.
  Portrait preparation over one second shows a GPU ring centered in the portrait's half.
  Menus use the right half; challenges use the left. Challenge portraits share the menu's
  face scale and 400 ms slide/fade, mirrored horizontally with a left entrance. Each new
  challenge state replays the entrance using cached pixels, without the reward glow or reveal.
  There is no loading text or per-frame GUI spinner repaint. Reduced motion uses a static ring.
- A loading screen stays plain for one second. At that deadline, progress below 70% (or
  unknown progress) permits artwork; 70% or above keeps it plain for the entire load.
  Selected artwork and optional GPU layers are not requested/allocated before this decision. Once qualified, reaching 70%
  later does not remove it. Only one successor is downloaded/prepared while one is shown.
- Loading backgrounds prepare/upload before display, then use GPU UV crop, ten-second pan,
  half-second eased crossfade and procedural vignette. Animation must not dirty/reupload
  the GUI canvas. Reuse an already prepared selected image. Keep only the current, outgoing
  and next textures; dispose unused and canceled results. Progress changes may still repaint the small GUI foreground.
- Babylon retains texture upload buffers for WebGL context restoration. Keep a loading
  ImageBitmap open until its owning texture is disposed; closing it immediately after upload
  breaks recovery. Use an owned data-texture identity to avoid coupling its bitmap lifetime
  to another scene's URL-cached texture. Close canceled bitmaps and released textures.
- `CachedArtwork.prepare()` filters, resizes, paints silhouette shadows and uploads before
  entrance/reveal. Its `_draw()` only places cached pixels. Cache keys include source,
  dimensions, framing, effects and density; animation changes GPU offset/opacity.
- Reward reveals, light rings and particles use shaders rather than per-frame canvas masks,
  filters or compositing. Each return to a ticket reward restarts its reveal and glow clocks,
  even for identical crystal rewards, while reusing prepared textures.
  Declaration portraits/backdrops/brushes prepare during table load;
  action titles select rows from a shared seven-row atlas. Warm both layers before playback.
  Atlas supersampling is bounded by the device texture-size limit and excluded from GUI
  inspection with `resourceAtlas` metadata.
- Non-interactive table avatar groups use `CachedGuiGroup`: crop native-density pixels,
  including overflowing nameplates, rank stars and shadows, into small GPU layers. Content
  or physical layout changes may refresh the cache; cut-in alpha/scale changes must not
  invalidate the full HUD backdrop. Keep opacity out of the cached pixels, refresh content
  changed while hidden, preserve layer order and dispose texture/layout observers together.
- Each playing declaration effect owns a reusable CPU vertex arena as well as its growing
  GPU buffers. Do not rebuild triangle records and flattened vertex arrays every pose.
  Transparent sorting uses original double-precision depths before Float32 rounding;
  reuse returned views only after the renderer consumes the previous pose. Independent
  effects must not share writable storage.
- Red-five recoloring and PNG encoding share one promise per value (4, 13, 22), including
  concurrent menu/table preparation. Contact shadows reuse a prepared 64 px Gaussian mask.
  Table text uses an authored glyph atlas; score/round surfaces change only with their data.
  Ordinary changed UI text/layout may paint, but repeated artwork rasterization must stay
  out of animation callbacks.
- The HTML bootstrap is removed only after the actual logo/control frame has painted, not
  merely after image load. Logo stays at the upper left; progress retains a 20 CSS-pixel
  bottom/right inset across density and resize. Replay download/table preparation share
  one loading presentation and progress identity.

- Optional tile numbers/letters compose into the native shared face atlas once per
  artwork/labels key, after red-five preparation. Preserve transparent padding and
  use the same prepared cells for GPU tiles, Canvas miniatures and the mesh preview.
  Toggling or switching styles invalidates this key; playback reuses it without
  repainting labels or uploading an unchanged atlas.

## Zen and PWA invariants

Read the persisted Zen flag in the HTML head before requesting optional resources. Switching
requires confirmation and a page reload and is unavailable during games. Zen skips avatars,
portraits, café/loading backgrounds, image pan/crossfade, custom stick models and
character declaration effects. Music follows the saved toggle and volume in every mode;
Zen defers music downloads while muted or at zero volume and prepares them when enabled. It retains the required logo/font, table resources and shared
Male1 voice. Economy/collection UI and requests, coin refills, purchases and draws stay disabled.
Saved table surfaces and tile backs still apply. The service worker must also skip optional
artwork installation in Zen.

`skadi-resources` is a stable CacheFirst runtime media cache: no age or entry-count expiration,
only successful responses, query-insensitive matching and byte-range support. Vite emits
content-hashed filenames with inlining disabled; changed bytes produce a different URL,
code-only updates reuse unchanged media. Public icons use revisioned precaching. Application
code is precached; runtime environment configuration is network-first; authentication and game
APIs remain online. Startup explicitly persists successful image downloads before SW control
so the first installation works offline. Browser storage eviction remains outside app control.
Never add an automatic cache prune that breaks the indefinite media policy.

## Earlier measured optimizations to preserve

The 14 December selector review (three ten-second captures, Chromium SwiftShader, 960×720,
density 1) reduced median frame CPU p95 from 12.8 to 0.4 ms, GUI paints from 216 to 10 and
sampled `texImage2D` work from 1,868 to 87 ms per ten seconds. Presentation-gap p95 stayed
roughly 23 ms: CPU/upload savings do not imply an equal frame-rate improvement. Menu art and
cut-ins share the tested screen-to-layer/UV transform. Tile visibility uses retained mesh
parts rather than descendant walks; unchanged dora state is skipped. Removed an unused
texture-reference list; browser navigation is not rebuilt/serialized on locked gameplay frames;
orientation is reused from resize/update state.

Earlier idle tile-decoration profiling found all 136 pooled tiles inspected every frame.
Skipping detached/disabled tiles reduced sampled updater CPU from about 0.147 to 0.039 ms
per rendered frame, while overall CPU stayed near 1.7 ms. Reused tiles still need reconsideration
and old glows/highlights must clear. Scene-owned body/back/face instance batches reduced opening
and crowded draw calls from 95/237 to 43/61 in that earlier experiment; crowded frame CPU
medians fell from 2.6 to 2.1 ms. Fading tiles temporarily leave batches and rejoin with their
current appearance. Hover uses a separate transform, remains available while discarding is
locked, and clears on pooling. These historical figures must not become unconditional budgets.

Tile faces now use a scene-owned atlas prepared/uploaded under the table loader, with
one normal and one red-face instance source. Different visible values no longer add
face draw calls as the rivers fill. Per-instance UV cells retain the original artwork
rotation/crop; temporary fading meshes receive the same cell as a uniform. Retain the
atlas canvas for context restoration, respect the texture-size cap and keep the original
per-value materials when hardware instancing is unavailable. Body overlays, picking and
hover remain independent per physical tile. The same late-round fixture drops from 61
to 37 draw calls (39%); this is a structural saving, not a hardware FPS guarantee.
Across three ten-second captures before/after at a 960×720 viewport (960×576 table,
Chromium SwiftShader), the median of frame CPU medians falls from 2.1 to 1.8 ms.
Frame-gap p95 remains noisy (61–83 ms before, 60–105 ms after), so these captures
do not establish a consistent presentation-rate gain. Validation passes all 1,027
Skadi unit tests, container lint/format/type checks for Skadi and Fenrir, and ten
Chromium cases covering crowded rivers, hover/dragging, audio, shader reuse, dora,
initial-deal appearance, tsumo reveal and red-five results. The initial-deal baseline
was refreshed for the already implemented composite action panel and verified again.

Draw/discard fades create lightweight ordinary meshes that share the batch source's
geometry, material and submesh ranges. Do not call `Mesh.clone` for these transient
meshes: its source-state deep copying appears in the 18 December slow-frame stacks.
Retain the per-tile atlas/back crops and picking handlers, then dispose fade meshes
and rejoin the existing instance batches on completion or interrupted restoration.
The native bot-turn regression changes nine deep mesh clones to zero. Local
per-draw preparation samples are 1.0–1.8 ms before and usually 0.2–0.9 ms after,
with a 10.2 ms outlier on the first draw of one after run. These diagnostic
timings do not establish a presentation FPS gain. The follow-up passes 1,028
unit tests, container lint/format/type checks and seven Chromium cases for fade
preparation, shader reuse, crowded rivers, audio, hover, discards and wall counts.

The 03:50 trace follow-up removes 34 full-screen HUD-backdrop uploads across two
win declarations, reducing them to zero in the native regression. Avatar content,
layout and shadows remain at native density; movement/fading is GPU compositing.
Effect geometry now reuses typed-array storage between poses instead of allocating
triangle objects and flattened output buffers. Reference hashes captured before the
change preserve all four styles' vertex bytes and transparent ordering. A local
400-pose CPU comparison remains close (roughly 0.54 seconds before and after), so
the effect change establishes allocation reduction, not a measured CPU/FPS gain.
The upload regression is causal evidence for removing avoidable GPU work; another
capture on the affected hardware is needed to assess the remaining presentation stalls.
Validation passes 1,031 Skadi unit tests, container lint/format/type checks for Skadi
and Fenrir, and nine Chromium cases for unchanged initial appearance, full-backdrop
upload avoidance, long nameplates, four cut-in directions, density-1/2 resizing,
Ron/Tsumo reveal timing and crowded-table draw budgets. Canvas inspection applies
cached-group GPU transforms rather than reporting their deliberately stationary GUI
layout. Reviewed cut-in/nameplate baselines include the earlier composite action panel.

## Validation of the 15 December fixes

The full Skadi suite passes 976 tests, plus container lint/format/type checks for Skadi and
Fenrir. The broader Chromium run passes 21 loading/resource/replay/Zen/selector cases;
12 loader-specific cases pass again after lazy shader allocation. The final GPU regression
also checks open bitmap buffers during display and their closure on hide. All three
production PWA cases pass, covering normal install/offline/practice, indefinite media reuse
and Zen install/offline exclusions. These are structural and functional checks, not a
before/after hardware FPS benchmark.

## Branch-split validation follow-up

- Loading callbacks may outlive their scene. A disposed GUI texture has no layer;
  display/hide callbacks must tolerate that state and report the loader as hidden.
  A NullEngine lifecycle test covers the actual scene disposal.
- Physical-pixel GUI borders do not shrink with logical layout dimensions. Reserve
  a small inset in the yaku list so rounding does not create a spurious scrollbar
  at 640×480. Browser checks cover 6, 12, 13 and 18 yaku and both viewport sizes.
- Development inspector imports must be discovered before tests capture optimized
  module URLs. Skadi explicitly prebundles the shared Babylon EngineStore entry;
  generated protocol clients remain excluded from dependency optimization.
- Canvas previews must explicitly display their LoadingScreen texture. The native
  multiplayer lobby is the development-only bootstrap exception: dismiss its HTML
  overlay once native controls exist, since a game canvas is created only on join.
  Tests assert that the overlay no longer intercepts the join button.
- Declaration title checks inspect the active shader atlas row and opacity;
  per-action `hud-action-*` GUI controls no longer exist. Pause offscreen player
  fixture canvases while a spectator warms its cache, keeping the real server
  delay and all waiting/countdown assertions intact.
- Keep table rendering, particle simulations and frame-performance captures at
  one worker and separate from CPU-heavy builds/unit runs. Lightweight menu and
  DOM/API cases on Fenrir's explicit parallel allowlist may use four workers.
  HMR source edits during any browser run can invalidate captured module URLs.

## Validation and profiling workflow

Use development containers through the root runner, and inspect `tmp/<service>_*.log`.

```sh
./run test Skadi
./run lint Skadi Fenrir
./run task Fenrir run skadi-bootstrap-loading.spec.ts skadi-loading-background-gate.spec.ts skadi-character-performance.spec.ts --no-deps --workers=1 --retries=0
./run task Fenrir run skadi-assets.spec.ts skadi-zen.spec.ts skadi-cached-artwork.spec.ts skadi-artwork-preparation.spec.ts skadi-portrait-loading.spec.ts --no-deps --workers=1 --retries=0
bash Skadi/tests/pwa.sh
./run task Fenrir profile-skadi review-menu menu
./run task Fenrir profile-skadi review-opening initial-deal
./run task Fenrir profile-skadi review-late late-round
```

Prefer causal assertions: no encoded-avatar GUI draws or ordinary-SVG measuring iframes;
no full GUI paints during GPU animation; bounded texture/mesh ownership; correct framebuffer
pixels and geometry. Collect frame/LoAF distributions as diagnostics, not hardware-dependent
CI thresholds. Inspect production builds and warm resources as well as cold Vite startup;
record which one was measured. Preserve before/after configurations and repeat on affected
hardware before making presentation/FPS claims. Raw captures belong in ignored local outputs,
not source control. Avoid committing account data embedded in traces.

Browser-test details learned during this work:

- Do not edit app source while a suite runs: Vite HMR can reload the page or create duplicate
  optimized-module identities. Resolve the real EngineStore import from the served inspection
  module before navigation instead of guessing its optimized URL.
- Run separate Playwright commands sequentially; they share/wipe `test-results`.
  The default Fenrir run schedules its DOM/API allowlist with four workers,
  then runs all other specs in the one-worker `chromium-isolated` phase. New
  specs start isolated. Do not run CPU-heavy unit/lint workloads alongside
  GPU/frame measurements. Focused runs need `--no-deps`; otherwise Playwright
  includes the entire isolated teardown phase even with file or grep filters.
- The 29 December local comparison passed nine menu/label cases in 16.2 seconds
  with one worker and 11.1 seconds with four. A 17-case tile/particle batch passed
  completely with one worker in 2.2 minutes. Four workers took 1.7 minutes but
  two snow checks timed out with execution-context destruction during cleanup;
  individual rendering cases were three to four times slower. Do not treat that
  failed run as a speedup or raise rendering timeouts to accommodate contention.
- CI run 52621976481 on 29 December also failed during concurrent menu startup:
  multiple five-second preview-readiness checks timed out and artwork/interaction
  cases exceeded their budgets before the isolated phase began. The earlier
  nine-case warm-menu result did not generalize to CI. Keep all Skadi canvas
  menus and mixed-service canvas journeys isolated; the four-worker phase is
  limited to DOM/API tests and socket decoding without rendering.
- Install `page.clock` before navigation. Rust/Wasm receives JavaScript
  `performance.now()` and `Date.now()` values, so browser fake time controls its
  animation and deadline clocks without a separate Wasm clock API. For deadline
  endpoints, `Fenrir/tests/utils/skadi-clock.ts` fast-forwards and renders one
  real frame rather than replaying thousands of frames. Keep `runFor` for
  intermediate animation and particle-physics evolution, real time for frame
  performance, and server-side fake clocks for service-owned deadlines.
- Bound functional animation settling by the virtual time advanced, while keeping
  the outer test timeout. A real-time polling limit around mocked frames can fail
  on a slower software GPU even when the animation meets its virtual deadline.
  Preserve every frame when checking flight textures or trajectories.
- Pause the fake clock only after startup/decode is ready, using a comfortably future deadline
  (for example one second). Image decoding may need frames. Restart the loader after pausing
  for deterministic gate boundaries. Trigger product actions through actual pointer input.
- Use fixed preview progress when measuring background paints: its default 300 ms progress
  timer legitimately dirties the foreground. Network time, fake animation time and rendering
  are separate; explicitly wait for a prepared successor before asserting its transition.
- WebGL ignores `UNPACK_FLIP_Y` for ImageBitmap sources. Orient bitmaps during preparation
  (`imageOrientation: flipY`) and compare off-center framebuffer pixels to catch inversions.
- With `preserveDrawingBuffer: false`, sample real WebGL pixels in `onAfterRender` or the same
  turn as the observed handoff. Reading the GUI backing canvas misses GPU artwork entirely.
- `Skadi/tests/pwa.sh` builds a disposable internal production preview with cleanup; do not
  replace served builds merely to validate SW caching. Use the existing service port reference;
  no port changes were needed for these fixes.

For inexplicable service 500s during testing, also check free disk space and database recovery.
An unbounded Mimir log previously filled the disk; container log rotation now caps files at
10 MB × 3. Do not reset/import the database as a routine performance-debugging step.

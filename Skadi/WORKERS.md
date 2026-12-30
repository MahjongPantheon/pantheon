# Preparation worker

Skadi keeps one WebGL2 canvas and one live Rust client. A single dedicated worker
prepares reusable resources with the same Wasm package; it does not run a second
renderer or send frame-by-frame game snapshots.

```mermaid
flowchart LR
  Host[Main JS: browser events and service adapters] --> Client[Main Rust/Wasm: presentation, picking, UI and sound]
  Client --> GPU[WebGL2 and Web Audio]
  Client -->|Asset URLs and job parameters| Worker[Worker: OffscreenCanvas and Rust preparation]
  Worker -->|ImageBitmap and owned float buffers| Client
```

| Worker prepares                                             | Main thread retains                                                                       |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Pinned loading pixels, menu filters and portrait shadows    | Browser image requests/metadata and yielded avatar pixel pinning                          |
| Title rows and menu portrait preparation                    | Font measurement, small SVG/GUI paints, title-atlas composition and GPU uploads           |
| Rigid GLB transforms, vertex flattening and cosmetic colors | Physical animation, picking, drawing and the existing WebGL context                       |
| Bounded source caches and canceled-result cleanup           | Input, focus, clipboard, history, storage, authentication, service adapters and Web Audio |

HTML image loading keeps the browser's image lifecycle and existing cache behavior.
Images stay unavailable to painters until decoding and any pixel pinning finish;
`complete` and natural dimensions alone do not release an image or its tile atlas.
A failed decode retries once after a browser-task yield, then records the failed
resource URL. Texture upload keys advance only after a successful upload, so an
interrupted table upload can retry on the next frame.
Menu, title and large loading jobs decode the encoded response inside the
worker with `force-cache`:
Chromium's HTML-image-to-bitmap conversion shifted their opaque AVIF colors by
up to two levels, while encoded decoding matched the reference pixels. This
adds a cache lookup after the browser image request (and another download if
the HTTP cache is unavailable), while preserving its lifecycle and URLs.
The worker fetches and parses models itself. Jobs run during preparation or when a
resource key changes; playback reuses their prepared results. Initial menu/table
loading waits for required jobs. Navigation keeps its current artwork visible
while the next portrait prepares.

Each Wasm instance has its own linear memory. Model bytes copy into worker Wasm;
wasm-bindgen returns an owned float array, whose buffer transfers to the host and
copies into main Wasm before GPU upload. The generated binding uses `.slice()`;
it never transfers `WebAssembly.Memory.buffer`. ImageBitmaps transfer ownership
without cloning a JavaScript RGBA array, though browser decoding, rasterization
and GPU upload can still copy pixels. Ordinary state updates still cross the
browser/Wasm bridge as UTF-8 JSON. Navigation and paint/scene revisions use small
signals instead of serializing diagnostic state every frame.

Small avatars retain the existing yielded Canvas-to-bitmap preparation: moving
them through an additional HTML-image-to-bitmap conversion increased startup
CPU and latency. It also preserves one request per avatar.

Greeting and declaration portraits retain the reference HTML-image Canvas path.
Direct bitmap/OffscreenCanvas resampling changed translucent and shadow edges
(two cut-in pixels and approximately 1,260 greeting pixels exceeded the original
screenshot threshold). These canvases prepare once per resource/layout key and
play back as cached GPU quads. Moving them is deferred until the browser paths
can preserve the existing images; no reference screenshots or tolerances change.

The worker adds a second Wasm instance and a source cache capped at twelve idle
images. Active jobs lease their inputs; generation checks reject stale results.
Transferred images remain open for their owning cache/texture lifetime and close
on eviction or disposal. Unsupported worker/OffscreenCanvas features retain the
existing main-thread path. A worker stopping after startup also falls back for
required images and models. The bootstrap stays until a real logo/control frame
paints, including content-hashed production assets. First-load cache persistence
now includes only completed image, model and audio requests, so media fetched
before service-worker control also survives an offline game reload. It does not
preload otherwise unused gameplay or Zen artwork.

## Measurement and validation

CPU captures use Chromium/SwiftShader at 960 × 720, density 1, fresh browser
contexts and a warmed development server. CDP `threadTicks` measures main-thread
CPU separately from wall time. The following ten seconds also count actual native
frame calls, so average CPU per frame can be compared despite GPU scheduling.
These measurements do not establish a hardware FPS improvement.

Medians of three captures before the worker (UI-kit commit `b87a2fcc`) and three
with this implementation:

| Scene | Startup main CPU, ms | Following 10 s main CPU, ms | Main CPU per native frame, ms | Ready wall time, ms |
| ----- | -------------------- | --------------------------- | ----------------------------- | ------------------- |
| Menu  | 291.5 → 312.6        | 287.6 → 225.2               | 0.479 → 0.374                 | 690 → 732           |
| Game  | 506.0 → 468.3        | 397.1 → 378.2               | 1.439 → 1.375                 | 1099 → 1088         |

Menu steady CPU fell 22%; game startup CPU fell 7% and steady CPU fell 5%.
The median largest game main-thread task used 169.9 ms CPU before and 95.7 ms
after (44% less), measured from trace thread durations rather than GPU waits.
Menu startup adds about 21 ms main CPU and 42 ms wall time. The second Wasm
instance, preparation round trips and cache reads have real overhead.

Game frame counts ranged from 244–277 after versus 271–276 before. Its per-frame
CPU ranges overlap (1.365–1.577 versus 1.427–1.469 ms); the small game steady
improvement is reported as aggregate CPU, not evidence of faster rendering.
Menu frame counts stayed at 601–602. All six final route captures had no page
errors. These are development/SwiftShader measurements, not total browser CPU
or a hardware FPS guarantee.

The ignored trace directory retains `before-worker-*` and `final-worker-*`
compressed traces, individual JSON reports and `skadi-worker-comparison.json`.

Reproduce captures through the development containers:

```sh
./run task Fenrir profile-skadi-native comparison
```

Repeat with three distinct labels for medians. Override `SKADI_URL` for another
development server. JSON summaries and compressed
traces stay in ignored `Fenrir/profiles.local/threads`. Run captures and browser
checks sequentially, with source unchanged and no concurrent builds/lint jobs.

The focused worker cases verify a real worker without `document`, prepared model
and title jobs, bitmap avatar draws, one download per standard avatar,
capability/runtime failure fallback and delayed-logo handoff. Original Fenrir
cases check resource reuse, pixel sampling, physical meshes, animation ordering,
loading gates, offline caching and Zen exclusions. A direct-game PWA regression
compares the complete tile layout and hand artwork across its first offline
reload; native static checks also cover WebGL context recovery, persisted audio
and language settings. The standalone helper follows native command IDs and the
current volume slider while retaining its original assertions.

# Skadi rasterization audit — 15 December 2026

The supplied Chrome trace records consecutive main-thread tasks of approximately 139 ms
and 129 ms when entering the character selector. The first is dominated by Babylon's
SVG fragment measurement creating hidden frames for ordinary icons; the second includes
AVIF decoding in the GUI texture upload. The 1.4-second profiler startup is tracing
overhead and is excluded from the application diagnosis.

| Path | Preparation and playback policy |
| --- | --- |
| Ordinary SVG icons | A pinned Babylon patch only measures actual `#fragment` references; ordinary images create no hidden iframe. Fragment sanitization/sandboxing remains. |
| Small character avatars | Non-Zen startup pins all 37 cards as shared ImageBitmaps. HUD and selector controls reuse them. Older browsers retain the decoded-image fallback. |
| Café and full portraits | Filtering, silhouette shadows, resizing and texture upload happen in explicit resource preparation. The drawing callback only places the prepared layer; entrances change GPU position/opacity. |
| Reward reveal and light | Subject/glow textures prepare once. Reveal masks, tints, rings and sparks run in GPU shaders; there is no per-frame offscreen canvas or full GUI upload. |
| Declaration portraits | The portrait/backdrop/brush texture prepares while the table loads. Actions no longer change its GUI controls. |
| Declaration titles | A shared seven-row atlas prepares every variant once per scene. Action changes only select its UV row and position. Atlas resolution follows the existing bounded supersampling policy. |
| Red tile faces | One promise per red face shares recoloring/PNG encoding between concurrent menu/table loads and later games. |
| Contact shadows | The existing 64px Gaussian mask is created during table construction. Playback only moves existing geometry; no per-frame CPU blur or shadow-map pass is introduced. |
| Table text | The existing authored glyph atlas loads with table resources. Score/round surfaces update only when data changes; they do not invoke browser font rasterization. |
| Fading panels and control text | Small layout-dependent masks stay cached until size/style changes. Ordinary changing UI/text still paints when state changes; these are not repeated artwork-preparation passes. |
| Loading backgrounds | Textures prepare before display. GPU crop/opacity/vignette changes perform the ten-second pan and half-second crossfade without GUI canvas paints. Only one successor prepares at a time; released/canceled textures are disposed. The one-second/70% gate and Zen exclusion remain. |

A local selector baseline created 11 SVG measuring frames and used 108 encoded-image
avatar draws. The corrected path creates zero measuring frames and uses 108 bitmap draws.
Frame timings are diagnostic, not portable hardware performance promises. Browser checks
assert the structural cause is removed instead of relying on flaky time thresholds.

Validation cases: SKADI-065, SKADI-099–102, cached-artwork motion, declaration preview,
Zen cases, and production PWA installation/offline reuse. Unit coverage includes decoding,
bitmap sharing/disposal, stale request cancellation, SVG fragment support and deduplicated
red-face preparation. The delayed portrait spinner appears only after one second and
animates through a shader without repainting the GUI texture.

The second supplied trace (`Trace-20261215T032556.json.gz`) captures 4.66 seconds of cold
Vite startup. A 532 ms task combines module/debugger initialization with a 205 ms mounting
microtask. Separately, sampled avatar bitmap preparation totals approximately 205 ms across startup
callbacks; this aggregate is not one task. Avatar downloads now remain parallel, but their
synchronous raster work yields between individual jobs. Viewport CSS is applied
before engine construction/resizing, and the hardware-scaling setter no longer causes a
second explicit resize (the trace attributes about 44 ms to `setMode` resizing).

Loading animation tasks of about 104 ms and 92 ms contain approximately 99 ms of
`texImage2D` and 82 ms of canvas `restore`, including deferred AVIF decode. Moving crop,
blend and vignette to prepared GPU textures removes that recurring GUI paint/upload path.
The browser regression checks zero GUI paints over five seconds of panning, bounded paints
at image-visibility changes, ten-second travel, half-second blending, and framebuffer colors
at two locations. Off-center sampling also checks ImageBitmap orientation; WebGL ignores
`UNPACK_FLIP_Y` for bitmap sources, so preparation supplies flipped pixels explicitly.
Optional GPU layers are allocated only after the gate permits artwork. Already prepared images are reused, and bitmap buffers
remain open for context restoration until their owning textures are disposed.

The 664 ms profiler-start task is instrumentation overhead. Most requests in this trace are
Vite modules; subsequent average rAF callback CPU is about 2.5 ms despite missed display
deadlines. These fixes remove identified causes, not every possible presentation stall.
See the [performance knowledge base](../../.codex/knowledge_base/Skadi_Performance.md) for
consolidated findings, resource/cache invariants and reproducible validation guidance.

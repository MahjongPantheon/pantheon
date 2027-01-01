# Rendering conformance

The Rust renderer preserves the game's authored world units, camera, transforms,
materials and animation timing. The [comparison viewer](tests/compare.html) uses
stored Fenrir captures; geometry expectations are retained as fixed test fixtures.
The retired renderer is available in Git history at `2d4cf926`.

| Feature             | Rust implementation                                                                                                                                                                                                                                                                                            |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Perspective camera  | The same orbit, target, FOV convention and camera-bound local hand as Skadi. The shader uses a view-projection matrix and a shared depth buffer.                                                                                                                                                               |
| Table               | The original tableBorder.glb, a 75-unit ground surface and the repeated floor/fabric textures.                                                                                                                                                                                                                 |
| Center console      | The original raised center.glb with its recessed slots. Scores, winds and round text are textures on planes at their original world coordinates.                                                                                                                                                               |
| Riichi sticks       | The original classic, wand, fish, feather and drumstick GLBs. Placement drops three world units over 350 ms and fades in.                                                                                                                                                                                      |
| Turn indicator      | A strip in the table plane, a 200 ms fade between turns and the original pulse period.                                                                                                                                                                                                                         |
| Lighting            | The original fixed spotlight and camera-bound fill, including the cone, angular exponent, linear range attenuation, illustrated lavender/warm response and grazing bevel edge. Body, face decals and the unlit center face keep their distinct material responses. Normals account for nonuniform model scale. |
| Shadows             | The original prepared 64 px Gaussian tile mask and 128 px octagonal center mask, colors, heights and center offset. One cached tile batch uses world-aligned bounds with the original padding and felt clipping. Flying tiles lose their contact until landing.                                                |
| Tiles               | The physical 26 × 19 × 15 mm rounded tile mesh, perspective transforms, per-tile back crops, red faces, matching, locks, replay danger tint and timed dora sheen.                                                                                                                                              |
| Dealing             | Groups of four around the table, followed by the final tiles and local sorting. The pieces fade and move in 3D.                                                                                                                                                                                                |
| Draws               | 140 ms movement and fade, with a 400 ms pause after the preceding discard lands.                                                                                                                                                                                                                               |
| Discards            | 450 ms cubic interpolation from the actual concealed or camera-bound hand pose. Position, quaternion rotation and scale travel together, with an arc above the surface.                                                                                                                                        |
| Calls               | 350 ms movement and fade. Called orientation, concealed kan backs and the extra shominkan tile remain physical tile poses.                                                                                                                                                                                     |
| Hand opening        | A 200 ms move and winning-draw hinge, followed by a 350 ms opening rotation. The winning tile stays flat as the rest of the hand opens.                                                                                                                                                                        |
| Declaration effects | Rust-generated moon, seal, aurora and gravity meshes, using the original geometry formulas and glass, metal and light material shaders. Their durations are 1900, 1550, 2400 and 2600 ms.                                                                                                                      |
| Presentation        | Incoming snapshots wait for physical movement and declaration presentation. Reconnection and hidden-tab restoration discard animation backlog.                                                                                                                                                                 |

The initial port drew the table and center in screen space, used SVG previews for
sticks and approximated tile projection and flight. Those paths have been removed.
Canvas 2D still supplies menus, HUD labels and the original kind of portrait artwork.
It also prepares text textures for the center's 3D planes.

The declaration glow uses a shared half-resolution buffer, a 24-pixel blur and
0.32 additive intensity, matching the original GlowLayer settings.

The Kyushukyuhai declaration cut-in uses 九種九牌. The central announcement after
hand opening uses separate 流局 artwork for exhaustive and all abortive draws,
including Kyushukyuhai. Both use outlined glyphs with the original violet palette.

## Verification

- `./run test Skadi` checks camera inversion, mesh dimensions, tile layout,
  procedural geometry, and the [captured effect poses and shadow masks](tests/fixtures/README.md).
- `./run task Fenrir run skadi-scene.spec.ts skadi-meld-layout.spec.ts --no-deps --workers=1 --retries=0`
  exercises real 3D presentation and picking, screenshots, and all five meld types
  from every supplier direction and all four viewpoints.
- `./run task Skadi parity` compares the Rust projection with every Common replay
  fixture independently. Browser and PWA runners are listed in [README](README.md).

Models are decompressed from the local assets during the Cargo build using
this project's locked meshoptimizer dependency. The browser receives the rigid mesh data
and Rust code. This avoids shipping a general glTF loader or meshoptimizer runtime.
The build therefore needs Node.js and the installed local dependencies.

## Remaining differences

The procedural effects use the original material shaders and a half-resolution
bloom pass. Adjacent Gaussian taps share linear texture reads: 13 reads per axis
retain the radius-12, sigma-4 kernel. A framebuffer comparison over 36 combinations
of image content, dimensions and directions differs by at most one 8-bit unit.

Physical tiles retain their own back crops through draw/discard transitions.
Raised face planes, separate body/back/face batches, backface culling, anisotropic
filtering and shared physical dimensions keep geometry, placement and sampling consistent.
Opening the winning hand pivots around its bottom edge, maintaining table contact.

Player groups cache their native-density pixels, including overflowing nameplates,
rank badges, stickers and shadows. Cut-in scale/opacity changes move GPU quads;
their actual transformed bounds remain available for picking and inspection.
Menu headers, gaming profiles and table badges share the same one-to-six star
mapping from Novice through Grandmaster. Results use the same rank titles.
Bot badges reuse the practice icon inside the existing 28 × 21 pixel space, with
the avatar's black 80% shadow, 16 pixel blur and 3 × 5 pixel offset. The icon is
prepared before table presentation and participates in the player cache key.
The challenged character leaves this badge space empty. The other Eidolons
keep their bot icons.
Geometry/material samples and the strict reference screenshots establish agreement
in the tested scenes. They do not establish pixel identity at every animation time
or a hardware frame-rate guarantee.

The common café lobby uses two labeled action buttons for matchmaking and AI
practice. They form a vertically centered stack aligned with the
main screen's choices, with no outer panel or welcome text. It has no chat log,
composer or scrollbar. Event and tournament lobbies retain their chat and action
column, and chat drafts remain scoped to their event lobby.

The application, assets, translations and build dependencies are self-contained in
Skadi. Regression checks use fixed numeric/image baselines and the canonical
client; no comparison service is required. Application bundles reject Babylon packages.

## Fenrir conformance follow-up

Run the complete Skadi selection against the canonical development client:

```sh
./run task Fenrir run skadi --no-deps --workers=1 --retries=0
```

The follow-up restores the native menus, profile, lobby/chat, replay wall, result
pages, waits, hand-opening timing, outfit progress and accessibility/input bounds
used by the existing tests. Inspection describes the actual renderer, resources,
controls and animation queues. It does not substitute a second rendering path.

Six scene PNG references were independently checked against untouched current
Babylon and refreshed with the user's approval: both rank-badge captures, riichi
sticks, score comparisons, round reset and the opened hand above three discard
rows. Those captures contained the older separate automatic-play buttons; the
current reference has a joined panel. The opened-hand capture also predates the
current win effect. Original test assertions and archived application files remain
unchanged.

The physical tile refinement intentionally replaces the historical tile proportions
and face sampling. Current scene PNGs record 26 × 19 × 15 mm tiles, 1.25 mm
rounding and uniformly fitted artwork. Geometry checks cover table contact,
three-row river clearance and the remaining pair beside four open kans from every
supplier direction and player seat.

Tile values share one padded atlas. The default Warl0ckNet S style preserves the
source image pixels and full canvases; FluffyStuff is rendered from the edited
FluffyStuff vector atlas with its guide and background layers excluded. Warl0ckNet
is a third choice rendered from its separately edited vector atlas. Settings
persist the selection across play, spectating, replay and Zen mode. Switching
retains the prepared atlas until the replacement is ready. Canvas tiles and the
instanced 3D face shader use the same cell geometry. Red fives occupy three unused
cells in the prepared atlas, shared by both painters. Tinting happens before GPU
mipmapping so white details remain visible on small tiles. Texture size and tile
draw counts stay unchanged.
The red-five dot and glyph share the same pigment across all three artwork styles;
the dot retains its pale outline with or without numbers and letters.

Tile models share the current physical bounds. Rounded restores the authored
shell from before the physical-tile refinement, scaling positions and inverse
normals into those bounds; Sharp retains the newer generated shell. Their flat
face extents also drive the shader, canvas miniatures and prepared Settings preview.
Sloppy discard defaults to On; Off removes only river jitter, preserving riichi
orientation, melds and every tile center. All three appearance preferences persist
in play, spectating, replay and Zen mode.

Gameplay closes the sticker picker after sending. The development sticker gallery
explicitly reopens the same real picker so repeated demonstrations remain possible.
An eligible loading screen with no selected background uses the café fallback;
optional artwork never joins the table's required-resource counter.

The native multiplayer harness uses the real socket API, middleware, Redux state
and Rust renderer. It preserves a newer confirmation request when a delayed
reaction belongs to the preceding playing phase. Stick observations retain their
actual cosmetic and pose while using stable absolute table-seat ordering.
Challenge forfeiting uses the reference label, position and direct server action.

Optional image completion invalidates the relevant interface without extending
the loader's required-resource count. Menu state changes also commit disabled
purchase controls immediately, so rapid input cannot use the previous
transaction's hit targets. Automatic shell progress remains unknown while its
resource graph is discovered; peak concurrent requests are not a total-work
count. Explicit resource progress retains the one-second, below-70% background
gate. Selected backgrounds rotate on the prepared GPU layers, with the café as
fallback. Runtime caching retains the reference media extensions, including fonts
and video, with indefinite reuse, query-insensitive matching and byte ranges.

The conformance restoration covered all 277 original Fenrir Skadi cases across
sequential default shards, focused reruns of corrected cases, and the five
disposable fixture runners. Original assertions remain unchanged. The native suite passes 37 tests;
the three explicit reference checks also pass, covering 4,382 shared replay
positions in 44 rounds, 16 effect poses and the original shadow masks.
Repository container lint, format and type checks pass.

The shared Rust [2D kit](src/kit/README.md) supplies the actual menu and HUD
surfaces, typography, buttons, images, collection grids, scrolling, badges,
progress/value controls, profile charts, joined tabs and text fields. Pages own
application state and commands. The single-line editor preserves Unicode
selections, normalizes pasted newline runs and supports bounded undo/redo and
clipboard cut; read-only fields remain selectable without emitting edits.
Focused browser checks cover the composed components and retain the original
opening-scene screenshot and physical panel/HUD assertions.

One dedicated preparation worker reuses native menu/title painters and model loading.
It transfers prepared bitmaps and owned model buffers; the live WebGL context,
3D meshes, animations, picking and UI remain in the existing client. Resource
generations and bounded caches dispose obsolete bitmaps. Missing worker
capabilities or a stopped worker retain the established preparation fallback.
Greeting and declaration portrait painters retain the HTML-image Canvas path
to preserve the original translucent/shadow edge pixels. They remain cached
outside playback. The original resource, animation, PWA and Zen cases exercise
this path, with
additional worker ownership/failure checks. The HTML bootstrap now hands off
only after a real logo or control frame paints. See [worker boundaries and CPU
measurements](WORKERS.md).

The first prepared frame also persists completed lazy model and audio URLs with
its image resources. A direct first game load can therefore restore its prepared
board offline even when those requests preceded service-worker control. The new
PWA regression retains every tile transform and the exact hand artwork across
reload; the original shell caching, immutable media and Zen cases still pass.

Physical melds use the shared tile length, width, thickness and seams. Added kan
retains its claimed tile's column and sits directly above it in the table plane.
`skadi-meld-layout.spec.ts` checks all five types, every supplier direction,
physical spacing and table contact at four viewpoints. It runs with the normal
Fenrir suite and requires only the canonical Rust client.

Follow-up interaction fixes keep action controls and their audible cue behind the
physical presentation barrier. An action arriving before its numbered clock is
still one request; submitting it retires its clock so delayed turn/clock packets
cannot redisplay the timer. Refocusing a visible window instantly applies the
latest queued table state and cancels stale motion, declarations and sound cues.
It preserves the connected decision and requires no server round trip. Hidden-tab
recovery still fetches authoritative state and blocks play while delaying its
visible reconnect overlay for one uninterrupted second. A discard awaiting its
first rendered frame remains a presentation barrier even after its nominal flight
duration; static restoration poses introduce no animation delay. Volume sliders accept
held mouse/touch pointer moves before release.

Manual hand arrangement commits the physical scene on every reorder, including
when sorting was already disabled. Gap previews and drops share projected slot
centers; hit rectangles follow the submitted tile poses and skip unchanged frames.
Replay declaration geometry and bloom share the table's cropped viewport when the
wall is open, including the half-resolution emissive target.

Win announcements and settlement share one effect per winner. Ron keeps its
original fixed anchor at the discarded tile, including when settlement arrives
later. Tsumo waits for settlement and the 200 ms drawn-tile reveal, then captures
that shown position once. Effect anchors remain fixed throughout playback.
Late or repeated packets cannot restart an effect. Each winner in multiple Ron
retains their own effect, and the next hand resets the records.

Sticker reactions have independent player lifetimes and retain Babylon's cubic
100 ms entrance, two-second hold and 100 ms exit. Preparation crops and uploads a
small shadowed texture once; playback changes GPU placement and opacity without
repainting the HUD. Recovery epochs seed existing IDs without replaying old
reactions. Reduced motion retains the alpha fade while keeping the final placement.

This follow-up passes 43 native tests and 39 distinct focused Fenrir cases,
including the original audio suite, multiplayer sticker delivery, all five meld
cut-ins, repeated hand manipulation and replay wall layouts at densities one and
two. Container lint, formatting and type checks pass. No archived application
files, existing assertions or screenshot baselines changed.

Hand release commits the selected slots immediately. Gap previews use the
currently displayed order on every drag. Drops during another player's action
update only the local hand tracks, retain other animations and carry the selected
order through buffered snapshots and same-round recovery. Explicit automatic
sorting and new round/player contexts still reset the order.

Automatic sorting moves tiles simultaneously, taking 400 ms after a deal and
600 ms for an existing hand. Moving tiles briefly shift backward toward the table
centre by a randomized fraction of their width. Each offset is prepared once per
sort and eases back to zero, with no per-frame randomness. Stationary tiles stay
still. A single-tile insertion instead lifts only the inserted tile clear of the
row while its neighbours shift sideways into place, then lowers it into its slot.
Its contact shadow clears at lift start and returns on landing. Sideways neighbours
retain their cached contacts throughout the insertion.
Manual drops commit immediately, and recovery/reduced motion skip playback.
The current drawn tile stays in its separate slot outside the sorting plan.
Rearranging other tiles preserves that gap. After a discard, a retained drawn
tile joins the concealed hand and can be sorted normally.

Drag-to-discard retains the accepted release pose until the authoritative discard
arrives, then uses that pose as the flight origin. Intermediate clock snapshots
cannot return it to the hand, and recovery clears the pending pose.

All replay hands sort by physical tile ID at every viewpoint, retaining the drawn
tile's separate slot and ignoring live manual sorting preferences. This changes
rendered layout without altering recorded hand or wall order. Meld take audio
waits for the actual placement tracks to finish after the declaration; it is
consumed before presenting the next buffered action.

Validation for these interaction/playback changes passes 47 native tests and 29
focused Fenrir cases, including all five meld sound timings, four replay viewpoints,
normal/double-density replay layouts, release-point discard flights and a hand
reorder interrupted by another player's declaration. Container lint, format and
type checks pass; archived code and existing reference assertions remain unchanged.

The team selector now composes a single-column avatar list on the left and a
vertical title/story panel beside it, with the outfit action fixed at the bottom
of that panel. It uses the kit's grid, padded scroll layout, selectable avatars,
story surface, typography, read-only field and progress button. Large portrait
framing and cached artwork stay on the existing GPU path. Long biographies have
independent wheel/touch/keyboard scrolling without moving the photo list or action.
The outfit funding test's former title-row placement assertion follows this new
layout; its transaction, progress, disabled-state and unlock assertions are retained.
Selector validation passes 47 native tests and 12 focused Fenrir cases, including
small-landscape layout, long-story touch scrolling, selection persistence, outfit
funding, portrait inspection and cached-avatar reuse. Container lint, formatting
and type checks pass.

The character list has a proportional UI-kit scrollbar in its existing gutter.
Mouse and touch drags preserve the thumb's grab position; track clicks page the
list, and wheel/keyboard scrolling keep the thumb in sync. The scrollbar hides
when all owned characters fit. Its logical scroll range remains independent of
physical-pixel rounding. Validation passes 48 native tests and eight focused
Fenrir cases for dragging, layout, selection, portraits and cached avatars, plus
container lint, formatting and type checks.

All scrollable containers now use the shared light violet scrollbar handle,
including biographies, both message panes, chat, profiles, shop/event/watch lists,
ticket notices, meld choices, stickers, replay rounds and the horizontal replay
wall. Independent panes retain separate offsets, and the wall retains content
dragging. Validation passes 49 native tests and 28 focused Fenrir cases, including
the existing profile, event, chat, modal-blocking and density-one/two replay
regressions. Container lint, formatting and type checks pass.

Content dragging now captures its starting container and applies the movement
threshold once. Small movements, direction changes and reversals at a boundary
follow the pointer, retaining fractional movement between events. Mouse and touch
release keep the final offset without selecting a list item or sending a sticker.
Watch and meld lists use clipped pixel offsets; watch painting remains bounded
to the visible rows. Validation passes 50 native tests and 27 focused Fenrir cases,
including actual character/sticker placement, cross-pane capture, subsequent
sticker taps, modal blocking and replay swipes at two densities. Container lint,
formatting and type checks pass.

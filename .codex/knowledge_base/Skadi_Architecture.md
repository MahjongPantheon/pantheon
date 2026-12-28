# Skadi architecture and implementation status

The canonical client is the self-contained Rust/Wasm project in `Skadi`, served
at `skadi.pantheon.local`. The Babylon implementation, its development container
and comparison hostname have been retired. Historical architecture notes and
source are available in Git history at `2d4cf926`.

Read [Skadi's README](../../Skadi/README.md), [worker boundaries](../../Skadi/WORKERS.md),
[rendering conformance](../../Skadi/CONFORMANCE.md), [performance invariants](Skadi_Performance.md)
and [service ports](Pantheon_Service_Ports.md) before changing these paths.

## Ownership and data flow

The renderer implements the subset required by Skadi. It has no general scene
engine or Babylon dependency. One WebGL canvas and Rust `Client` persist through
menus, games, replays and spectating.

| Module | Responsibility |
| --- | --- |
| `Skadi/web/main.ts` | Browser startup, persistent canvas/client, frame loop, resize/input forwarding and preparation-worker setup. |
| `Skadi/web/bridge.ts` | Projects menu/Redux state to Rust as UTF-8 JSON, dispatches native commands to the existing model and service APIs, and owns route presentation. |
| `Skadi/web/routes.ts` | Replay loading and spectator connection/queue integration. |
| `Skadi/app/gui/application/MenuModel.ts` | Authentication, menus/lobbies, account/collection/shop/messages/profile loading and navigation state. |
| `Skadi/app/gui/application/LoginFrame.ts` | Hosts Forseti's native authentication iframe and validates its message origin/nonce. |
| `Skadi/app/backend` | Existing Twirp/Socket.IO adapters, Redux store, reducers and middleware. |
| `Skadi/src/lib.rs` | Native client, ordered presentation, input dispatch, lifecycle and frame coordination. |
| `Skadi/src/scene.rs`, `world.rs`, `render.rs` | Physical tile state/transforms, specialized 3D rendering and GPU resources. |
| `Skadi/src/ui.rs`, `kit`, `menu.rs`, `table.rs` | Shared Canvas 2D controls, menus, HUD and results. |
| `Skadi/src/audio.rs` | Web Audio resources, preferences and playback tied to presentation. |
| `Skadi/src/replay.rs` | Native replay playback and viewpoint controls. |

Server state flows through the service adapters and Redux, then the bridge and
native presentation queue. User actions return through native commands, the
bridge and the existing APIs. Njord remains authoritative for hand legality,
reactions, clocks and settlement. Common owns shared game types, Socket.IO
contracts, replay parsing and generated Twirp clients. Change protobuf contracts
in `Common/proto`, then regenerate with `./run proto-gen`.

Every game packet is a presentation step; menu notifications may be combined.
Controls and action audio wait for physical tile/declaration presentation. Local
hand ordering is preserved through same-round updates and recovery; replay hands
are sorted. Reconnection blocks interaction immediately and delays its visible
frame by one uninterrupted second. AI exit bypasses queued presentation and asks
the authenticated server owner to release the practice match.

## Preparation, resources and browser boundaries

A dedicated preparation worker runs another instance of the same Rust/Wasm
package for model transforms and reusable artwork/pixel preparation. Owned model
buffers and ImageBitmaps transfer back; each Wasm instance has its own memory.
The live WebGL context, frame loop, picking, browser input, Canvas UI and Web Audio
remain in the host. See `Skadi/WORKERS.md` for measured boundaries and fallbacks.

Assets, translations, fonts, models and attribution live in `Skadi`. Cargo prepares
local GLBs using the locked meshoptimizer dependency. There are no imports or
mounts from another client. Prepared resources are reused during animation;
resource generations reject obsolete work and release its owned buffers/bitmaps.

Preserve the preparation, cache, loading and Zen invariants in the performance
knowledge base. Code and public icons are precached. Content-hashed media uses
the stable `skadi-resources` CacheFirst cache without age/count expiration.
Runtime configuration is network-first; authentication and game APIs stay online.
Zen omits optional artwork, character effects and economy operations. Music follows
the saved audio preference and volume, with muted Zen tracks loaded only when enabled.
Seasonal menu particles have independent saved snow/sakura settings and do not
run during games, replays or spectating.

## Development and validation

Compose owns the development watcher and source mounts. Vite listens inside
Skadi on port 4014 behind Nginx; shared Compose publishes host 4014 to container
80. Source/image production serve the static bundle. Consult the port reference
and `compose.yaml`/`compose.dev.yaml` for networking changes.

```sh
./run lint Skadi Fenrir
./run test Skadi
./run task Skadi build development
./run task Fenrir run skadi-scene.spec.ts skadi-meld-layout.spec.ts --project=chromium --workers=1 --retries=0
bash Skadi/tests/multiplayer.sh
bash Skadi/tests/character-challenges.sh
bash Skadi/tests/messages.sh
bash Skadi/tests/shop.sh
bash Skadi/tests/pwa.sh
```

Run browser/GPU checks sequentially, with served source unchanged and without
concurrent CPU-heavy builds or unit suites. `Skadi/tasks.sh` and the root runner
own checks; do not substitute host typechecks for development-container checks.
Container/runner changes also require `./run infra-test` and runtime routing checks.

The development gallery at `/screen-preview` uses isolated local data for menu,
authentication, profile, reward, status and game states. `/__scene-tests__` uses
real reducers, native drawing/picking and fixture ingress without a live game.
Inspection compatibility helpers expose actual native controls/scene state for
Fenrir; they are not a second renderer. Production bundles exclude these routes.

Existing Fenrir screenshots remain visual baselines. Fixed captures in
`Skadi/tests/fixtures` preserve effect poses and shadow masks; the normal native
suite checks them. `Fenrir/tests/fixtures/skadi-meld-layout.json` preserves all
meld types/supplier directions for four-viewpoint checks. These tests require no
retired implementation or comparison server. Review intentional baseline changes
independently of implementation edits. Temporary captures belong in ignored
`test-results`, not in source control.

# Skadi

The Rust/wasm-pack game client at [skadi.pantheon.local](http://skadi.pantheon.local).
The retired Babylon implementation is available in Git history before its removal.

## The Mahjong Academy

Students from all seven worlds come to Eastern Harbour, a small town in the
Middle World, to learn mahjong. Little Sparrow is the Academy’s café. Anyone
can come in for a game with friends or students. If the wooden sparrow on the
shelf faces the room, someone needs a fourth.

Haruka Saeki and Midori Hayase are the first acquaintances on your team.
Haruka plays for you until you choose another teammate. Buy a silver or gold
lucky ticket and send it as a paper sparrow for a chance to meet someone
new. Outscore the visitor in an East-only match and they join your team.
Once everyone has joined, using either ticket gives two wishing crystals.

See the [Academy guide](../.codex/knowledge_base/Skadi_Little_Sparrow.md),
[everyday life in the Middle World](../.codex/knowledge_base/Skadi_Places.md),
the [character guide](../.codex/knowledge_base/Skadi_Characters.md),
[Wednesday from This End](../.codex/knowledge_base/Skadi_Wednesday_From_This_End.md)
and [Frey’s ticket rules](../Frey/README.md#online-character-tickets-and-selection).
Skadi owns the [English character names and stories](app/i18n/characters.ts)
and their [translations](app/i18n/README.md). Each English message is also
the fallback when a translation is unavailable. Use the stable IDs from
[Frey’s catalogue](../Frey/app/models/onlineCharacterCatalog.ts).

Challenge offers and results show the visitor’s speech beside a horizontally
mirrored portrait on the left. Portraits use the main screen’s face scale and
400 ms slide and fade, entering from the left with cached artwork.
Only the initial offer displays the “New acquaintance!” title.
After a win, Go to team opens the selector with the new teammate previewed.
Declining first shows the visitor's declined response, which also survives reload.
Go back then shows the two-crystal reward reveal. After an unsuccessful challenge,
Go back shows its five-crystal reward reveal. Both reward screens
return to the main screen with the player’s currently selected teammate on the right.

Friendly matches are available from the main page and common lobby. Share the
room's join link with the top-right link icon to fill its four portrait columns.
Successful copying shows a checkmark for five seconds; copying again restarts
that window. Both icon states retain translated accessible names and help hints.
Each player toggles their
Ready flag with the bottom-right button. Once all four are ready, the room owner
uses Start match to begin with shuffled winds. Room portraits use the main page's face scale and crop
to the bright card borders, including their cut corners. Frosted café backgrounds
sit behind the portraits. Each player's name, rank stars and RP count overlap the
portrait at the bottom, with a green ready checkmark above the right edge. Zen keeps the
room controls and player information without loading portraits.
Empty seats offer Add bot to the owner. Eidolon bots are ready immediately and
the owner can remove them until the game starts. Ownership passes to a remaining
human if the owner leaves. Their player blocks show a robot icon and omit RP.
Friendly matches use common-lobby rules and cost nothing to enter. Their results
and replays appear in history with a Friendly match label, without RP, coins,
ranked statistics or achievement rewards. Guests can join with the link.
The My team button opens character selection without leaving the room. Returning
with Back or browser history keeps the seat and ready flag; a new character or
outfit is shared with the other players. A session starting takes priority over
the selector. The button follows the existing guest and Zen restrictions.
Failed joins show the reason without empty seats or room controls. Full rooms
and temporary failures offer Retry; unavailable links and conflicting membership
offer Back. Pending joins show Loading. Starting rooms retain player information
and hide join links, character selection, Ready and composition controls.
The `/screen-preview?screen=friendly` gallery shows the four-column layout.
`bash Skadi/tests/friendly-matches.sh` checks the real room flow in an isolated
Redis namespace; its fast engine fixture also verifies history and reward isolation.

The [turbo timer evaluation](../docs/technical/little-sparrow-turbo-timing.md)
describes a proposed opt-in 0+5 event preset, current deadline behavior and the
validation needed before a pilot. The common lobby keeps its 20+5 default.

## Physical tiles

Tiles use 26 × 19 × 15 mm proportions. **Rounded** restores the original authored
shell, fitted to these shared bounds; **Sharp** keeps the newer model with its
1.25 mm edge bevel. Both share all hand, river, meld, contact and picking dimensions.
The specification in `assets/models/tile-dimensions.json` also generates the Rust
dimensions used by hands, rivers, riichi tiles, melds, opening hinges, picking,
contact shadows and sorting clearance. Meld rows reserve room for the remaining
revealed hand, including the pair beside four open kans. After changing it, regenerate the source
asset with `node web/tile-model.mjs`, then run the normal Wasm build. Unit tests
reject an asset that no longer matches the specification.

The tile mesh is shared by all instances and retains separate ivory, back and
ink batches. Face artwork preserves the original 200 × 300 source canvas for
every value, fitted without stretching. The same fitting is used by waits,
dora and result tiles.

**Settings → Tile artwork** offers **Warl0ckNet S** (the original default),
**Warl0ckNet** (the edited WarL0ckNet atlas) and **FluffyStuff** (the edited
FluffyStuff atlas). Existing saved artwork choices retain their stable IDs.
**Tile model** offers **Rounded** (the original shell, restored as the default)
and **Sharp**. **Sloppy discard** defaults to **On**; Off packs straight discards
edge to edge, preserving sideways riichi tiles.
On uses the original visible rotation range of up to about three degrees.
River tiles pack by their tilted footprints, retaining only a narrow seam.
The prepared preview on the right shows a single 1-sou tile using the selected
mesh, artwork and discard tilt. It reuses the table shader and is regenerated
only when its selected options change.
The selection is saved on this browser and applies to play, spectating, replays,
waits, dora, result hands and replay walls, including Zen mode. Switching keeps
using the prepared artwork until the selected atlas finishes loading.

Discard wait popups show tile faces and remaining-copy counts. Only waits with no
yaku carry a warning; numeric han, yakuman and riichi labels are omitted. Selecting
riichi removes the missing-yaku warning without changing the underlying damaten
analysis.

Each style uses one 1856 × 1660 AVIF atlas with 34 padded cells. All three use
the character/background baseline: 10-bit YUV 4:2:2, quantizer 24 for color and
alpha. The original atlas retains the original artwork layout. FluffyStuff is
exported from the hand-edited [FluffyStuff vector atlas](artwork/tile-values-fluffystuff.svg), with its
guides and preview background hidden. Export a temporary PNG after saving SVG
edits with `./run exec Skadi node web/aligned-tiles.mjs --write`, then compress it with
`node Skadi/web/compress-tile-atlas.mjs aligned Skadi/test-results/tile-values-aligned.png`.
WarL0ckNet uses the edited [WarL0ckNet vector atlas](artwork/tile-values-warlock.svg);
export its temporary PNG with
`./run exec Skadi node web/export-vector-tiles.mjs test-results/tile-values-warlock.png artwork/tile-values-warlock.svg`,
then run `node Skadi/web/compress-tile-atlas.mjs warlock Skadi/test-results/tile-values-warlock.png`.
Compression runs on the authoring host with libavif's `avifenc` installed.
The exporters never rewrite the SVGs. Red-five tinting preserves white details in both 3D and canvas
tiles. Source frame hashes and atlas geometry live in `artwork/tile-atlas.json`.
`artwork/tile-encodings.json` records source/export fingerprints and encoder settings.
Asset attribution is recorded in `public/ASSETS-LICENSE.txt`.

Open the authoring previews [Original](artwork/tile-values-original.guides.svg) or
[Photo layout](artwork/tile-values-aligned.guides.svg) to see the atlas boundaries.
Blue borders mark the 200 × 300 artwork cells; dashed gray borders include their
16 px padding. Labels identify each tile kind, including the blank Haku cell.
The SVGs have separate background, linked artwork and guides layers for editors.
They reference the game AVIFs, so exported edits appear on reopening the preview.
These previews live outside `assets` and are excluded from the game build;
the runtime AVIFs contain no guides. Regenerate the previews after changing atlas
geometry with `./run exec Skadi node web/tile-atlas-guides.mjs --write`.

For editing individual tile elements, use the self-contained
[FluffyStuff vector atlas](artwork/tile-values-fluffystuff.svg). Its 34 named tile
groups contain editable paths and shapes, with independent copies of repeated
elements and separate guide/background layers. See the [editing and export guide](artwork/README.md)
for source attribution and transparent PNG export without guides.
An alternate [WarL0ckNet vector atlas](artwork/tile-values-warlock.svg) provides
the same editable layers and cell geometry using that project's glyph artwork.

## Development

Use the root runner with the development stack described in [README](../README.md).
The scoring types come from the published npm package `riichi-rs-bundlers` 2.2.0,
pinned in Skadi's manifest and lockfile. All build modes install it from the registry
without a neighboring `riichi-rs` checkout or an additional BuildKit context.
Skadi's development image includes Rust 1.100.0, the Wasm target, wasm-pack,
wasm-bindgen, Node and the regular Pantheon frontend tools. Production images
contain the static game and Nginx without the Rust toolchain.

The independent `rust-toolchain` Docker stage downloads the official static musl
releases of [wasm-pack 0.15.1](https://github.com/wasm-bindgen/wasm-pack/releases/tag/v0.15.1)
and [wasm-bindgen 0.2.130](https://github.com/wasm-bindgen/wasm-bindgen/releases/tag/0.2.130)
for AMD64 or ARM64, verifying pinned SHA-256 checksums before installation.
Neither CLI nor its Rust dependencies are compiled during image construction.
Keep the bindgen version in `tools/install-wasm-tools.sh` aligned with `Cargo.lock`
when upgrading, and update the release checksums for both architectures.
Application source changes reuse the tooling stage; the image publishing workflow
also saves it in a separate GitHub Actions cache per architecture, shared by the
development and production builds. A cold build still downloads Rust components
and tooling, while warm builds reuse those layers without a separate base image.

```sh
./run dev --detach
./run task Skadi build development
./run lint Skadi
./run test Skadi
```

The development watcher builds Wasm at startup, then serves Vite on container
port 4014 through Nginx and the normal port 80 reverse proxy. After changing Rust,
run `./run task Skadi wasm`; Vite reloads the generated package. TypeScript/assets
use Vite's normal watcher. Source/image production modes use `Skadi-dist`.
Switching between visible windows retains the current decision and accepts the
first returning click. Returning from a hidden tab or a disconnected socket
still resynchronizes with the server and blocks input until recovery completes.
The production prebuild keeps originals and creates gzip sidecars at level 9 for
JavaScript, CSS, WOFF2, GLB, Wasm and SVG files. Nginx serves these files directly
when the client accepts gzip, including the service worker, and varies responses
by `Accept-Encoding`.
The client mounts the replay directory read-only.
Visible games, replays and broadcasts request a screen wake lock so mobile screens
stay on during play. Leaving the table releases it; returning to a visible tab
requests a new lock. Availability follows the browser's
[Screen Wake Lock API](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API),
including secure-context and power-saving restrictions. Unsupported or denied
locks do not interrupt the game.
Replay JSON is resolved from `<first-two-UUID-characters>/<uuid>.json`; Nginx
keeps `/replays/<uuid>.json` URLs and supports flat files during migration.
The unit task checks both development/static Nginx routing with real HTTP requests.
Each profile history entry has separate replay and Tenhou6 JSON buttons. Replays
open in the current tab, retaining the native client, canvas and audio context.
Exit and browser Back return to the previous menu; Forward reopens the replay.
Leaving a loading replay aborts its fetch, and an own live match takes priority
over replay loading or playback. Failed downloads can be retried in place.
Direct replay links remain shareable and work without signing in. The
JSON button opens Njord's standard-format export in a new tab; Skadi playback
continues to use the complete replay with its Pantheon extension.
Replay ranks use recorded player snapshots or the recorded pre-session settlement
ranks. Older Pantheon recordings without ranks fall back to Mimir's public current
ranks; an unavailable lookup does not block playback. External Tenhou seat IDs
never request Pantheon player profiles.
The replay screen also exports the complete loaded game as standard Tenhou6 JSON
in a new tab. This works offline and for external replay URLs; exported JSON
contains no Pantheon extension or player-profile metadata.

Phones and tablets show the orientation fallback in portrait. Desktop browsers
keep menus and games available in tall windows, using the fitted landscape canvas.
The mobile portrait-orientation fallback includes **Install application**. It opens the
browser's saved PWA installation prompt when available and otherwise explains
manual installation through the Share or main menu. The button is hidden when
running as an installed application.

## Ownership

Screens and modal overlays crossfade for 200 ms using two prepared GPU interface
textures. Interrupted fades retain the visible blend; resizing and reduced motion
apply the final interface immediately. Playback does not repaint the interface canvas.
Button states, tab changes and item selection update immediately and stop an
unfinished interface fade when necessary.

Matchmaking continues while gaming profiles, messages, the shop or the team
selector are open. Silver and gold ticket buttons stay disabled until matchmaking
ends; queued navigation cannot open ticket pages. A bottom-left status notice stays
visible, with space reserved below event-lobby chat and its composer. Back returns
to the same lobby without re-entering it or cancelling the queue. Leaving that
lobby asks for confirmation, including through browser history. A match
starting takes priority over every menu and dismisses any leave confirmation.

Watching a game from the ongoing-games list keeps the existing native client and
audio context, so background music continues without another activation click.
The watch URL remains shareable; Back and the table exit return to the list,
and Forward reconnects to the broadcast without reloading the document.

Live player stickers bypass the physical table presentation queue and retain
their latest IDs through queued snapshots, so table animations never delay
reactions or replay expired ones. Reconnects still suppress old reactions.
The existing 2.2-second reaction lifetime sequences the avatar exit, sticker
entrance/hold/exit and avatar return without an overlapping fade or an idle gap.
Reduced motion keeps the same handoffs and fades without scaling. Both layers
reuse prepared GPU artwork throughout playback.

Animation-only header and drawer frames repaint pixel-aligned damage regions and
patch the existing interface texture. They retain the same Canvas painters,
crossfade clock, clipping and input geometry; content, resource and layout changes
still repaint the full interface. Replay player artwork keys use only that seat's
interaction state. The table console compares borrowed inputs before rebuilding
its cached snapshot, and reduced-motion final standings paint once on arrival.
`skadi-redraw.spec.ts` compares partial updates with full-paint framebuffer pixels
and hit targets at the same timestamp, alongside upload/cache regressions.

Automatic pass of melds skips optional chi, pon and open-kan calls on another
player's discard. Closed and added kan remain available on the player's own
turn, with their normal action cue, choice picker and reconnect behavior.
Ron, tsumo, riichi and abortive-draw offers remain manual unless their separate
automatic-play option applies.
Automatic winning retains its current choice between rounds for the current
session, including reconnects and multiple tabs. Every new session starts with
winning off. This behavior is automatic and has no separate Settings option or
browser-wide preference. Sorting and meld passing still reset at each deal;
automatic draw and discard retains its existing behavior.

Icon controls show their translated names after hovering for 600 ms. On touch
screens, hold an icon for the same time to read its hint without activating it;
the hint remains briefly after release. Short taps keep their usual action.
This also explains the collapsed automation buttons and disabled replay controls.
Hints stay inside the fitted viewport. Their cached foreground layer is drawn
above seasonal effects and click ripples and provides no snow or petal collision
surfaces. Only a changed label, placement or display density uploads its short
texture band; seasonal playback reuses it. **Settings → Help popups** enables or
disables hover and touch-hold hints, defaults to On and persists on this browser.
Popup text is centered. Appearance and disappearance use 100 ms GPU opacity fades;
reduced motion applies the final visibility immediately.

Replay transport has previous/next round, previous/next viewed-player action,
previous/next turn and play/pause controls. They share one half-height strip with
separators; icon sizes, order and full-height touch/click targets are retained.
The transparent margins still activate their buttons, while separators do not
advance the table underneath. Player-action jumps include discards,
chi, pon, every kan type and wins, crossing round boundaries when needed. Shift
with Left/Right selects those actions; Page Up/Down selects rounds. Left/Right
still steps turns and Space toggles playback. The wheel steps turns and pauses
playback; repeated events in one wheel burst are bounded. The round list and
settings keep their normal scrolling, and the wheel over the wall scrolls it.
Replay hands register no tile hover or selection targets. Moving over them does
not lift tiles, highlight matching tiles or play selection sounds. Live play,
spectator tile interactions and replay display preferences keep their behavior.
Click a player's portrait or nameplate to select that perspective directly in
replays and spectating. The current player has a gold frame and selected button
state. The eye badge remains alongside other players' names; selecting the
current perspective leaves playback position and timing untouched. Zen keeps
large nameplate targets without loading portraits.
Played rounds uses Japanese wind kanji and round numbers beside the honba icon and
count. Outcomes sit below them; winning entries show the nickname, the discarder
in parentheses for Ron, and han. Fu appears from five han upward. Multiple Ron
winners have separate sub-rows, each with its yaku list on the next line. The same
second column shows exhaustive-draw names after a Tempai label, or the all-tenpai,
all-noten or abortive-draw summary. The signed-in participant is highlighted only
in relevant nickname text, independently of the viewed seat. The selector has no
column headings, tracked-player caption or point-change display.
The replay drawer groups hand visibility, wall visibility, wait highlights and
tsumogiri highlights. Both highlight options start enabled and remain selected
while seeking or changing perspective. Wait highlights appear with all hands
shown and stay unavailable when event rules prohibit wait assistance. Turning
off tsumogiri shading keeps the recorded discard data and playback position.
Winner scoring panels fit short yaku lists, center the hand and scoring breakdown,
and retain the two-column layout for dense lists. Payment cards show current
placements from final settlement scores, breaking ties by initial seat order.
Each card has a large placement badge at the bottom-right. The ranks come from
final settlement scores and stay hidden during the score-transfer animation.
The score and its change below share a fixed right edge throughout the animation. After score
redistribution finishes, placements reveal from #1 to #4 with a 100 ms fade each
and a 500 ms pause between fades. One cached four-label atlas supplies the GPU
reveals; reduced motion and confirmed results show the complete standings immediately.
Coin counters open Magic tools in the shop; wishing-crystal counters open its
first tab, Riichi sticks, including at a zero balance. There is no separate Shop button.
The shop offers a separate free 1,000-coin refill action at zero coins. Its daily
eligibility, cooldown notice and retry behavior remain server-authoritative.

Before the final scheduled hand and every extension hand, the table shows untranslated
オーラス for one second, including 200 ms fades at either end. In a hanchan this
includes South 4 and West 1–4, including dealer repeats. Its prepared GPU artwork uses
outlined Source Han Sans JP Bold glyphs (SIL OFL, `assets/table-font/OFL.txt`),
matching the draw announcement. Njord supplies the zero-based `lastRound` in
snapshots; reconnects and repeated snapshots never replay the announcement.

Pending menu actions keep their button text in place and show a small spinner over
the bottom-right corner, preserving all label, price and icon positions. Other
actions stay disabled until the request finishes; there is no blocking loading
popup for purchases, gifts, refills or challenges.

Settings uses the shared dimmed overlay with a centered panel and its close button
at the top right of the screen. Options are grouped into Sounds & music,
Skip & tsumogiri, Language and Other on the left, with tile appearance and its
prepared preview on the right. Language flags are half size; Zen and the
available seasonal effect appear under Other. That section is omitted during games.
Watching and replay Settings omit Skip & tsumogiri. The panel starts with its
first option group and keeps the appearance preview visible in every mode.
Gold-filled toggles with a thicker border are enabled; purple toggles are off.
Menu and AI-game settings share this convention and the same saved preferences.
**Numbers and letters** optionally annotates all tile styles with 1–9, E/S/W/N
for winds and Wh/G/R for dragons. It starts off and persists locally. The
shared atlas overlays larger, white-outlined labels on unchanged artwork once per style/option,
including red fives; table tiles, miniatures and the mesh preview use that atlas.
Red fives carry a red dot with a pale outline in every artwork style, with or
without labels. The dot sits left of the characters/circles or above the bamboo.
Other dora tiles have no corner marks or full-face gold tint.
Events without red dora render those physical tiles as ordinary unmarked fives.
The dora shimmer crosses the full face over one second, once every three seconds.
Its shared native phase drives the shader and inspection without repainting the HUD.
Dimmed tiles use lighter shading. All tile highlight colors and dimming also
apply to the value artwork and optional number/letter annotations.
Lobby rule summaries name Hanchan (East–South) or Tonpuusen (East only) and explain
the effective extra-wind setting, target points, one-extra-wind limit and dealer
repeats. The explanation follows Njord's end conditions and changes with event rules.
Zen mode follows the saved music toggle and volume. Its music controls stay
available; muted or zero-volume Zen startup skips music downloads until enabled.
Lobby, game and riichi music retain their usual presentation and visibility rules.
Own decisions tick once per second at five through one seconds remaining,
including reserve time. The existing short click follows the Effects toggle and
volume. Hidden/disconnected samples and long presentation gaps do not replay
missed ticks; results, broadcasts and replays stay silent.

On phones and tablets, tap a hand tile to select and lift it, then tap the same
physical tile again to discard it. Tapping another tile moves the selection.
Dropping a tile away from the hand discards immediately; returning a drag to its
starting place selects it. Horizontal hand reordering remains available. Desktop
mouse and touch input retain their existing single-click discard behavior.

`src` owns the specialized WebGL2 renderer, Canvas 2D menus/HUD, Web Audio,
physical animations, picking and replay presentation. Shared 2D controls live in
the native [UI kit](src/kit/README.md) and are reused by the menus and HUD.

First-time players see a three-message welcome in Little Sparrow: the café
opening, then two messages from Haruka with her portrait on the right. The
opening block fits the full localized message and keeps its size throughout
the reveal. Each text block fades in over 250 ms before its letters reveal with magical glints;
a click anywhere reveals the current message, and a subsequent click advances.
Enter and Space work too. Reduced
motion reveals text immediately, and Zen keeps the text without optional art.
Only closing the final message records completion. Accounts with a confirmed
email see the nickname editor between Haruka's greeting and the final message.
Saving, closing or pressing Escape continues to that final message.
Code-phrase accounts keep the name chosen during registration and skip
the editor. Registered and code-phrase accounts use Frey's persistent
`welcome_completed` flag; anonymous players skip the welcome and enter the lobby
directly. The last message shows three silver
tickets and 3,000 coins using the same gift previews as messages. New wallets
start at zero; the backend grants the gift atomically with the flag. The menu
loads the confirmed wallet before opening, and retries cannot duplicate gifts.
An unfinished story restarts on reload. Failed reads and saves offer a retry;
navigation stays blocked until completion is confirmed. Existing replay/watch
routes and automatic game recovery keep their normal behavior.
The development gallery has `welcome`, `welcome-haruka` and `welcome-team`
previews; these never modify a real account or browser completion flag.
The login screen has a language button in the top right. Its popup reuses the
Settings language cards, saves the shared language preference and updates the
Forseti login form. Welcome messages and prompts use the selected language.

Gaming profiles offer a nickname button beside the player block after email
confirmation. Forseti owns the single-field form in a sandboxed iframe; Skadi
provides a dimmed native modal that blocks canvas input and closes on success.
Only the separate Pantheon online nickname changes. Code-phrase accounts and
guests cannot use the editor. The screen preview never reads or edits a real account.

Event lobby administrators can open an alphabetical online-player roster with
Mute/Unmute controls. Its scrollbar and content dragging are independent of chat.
Opening it hides the portrait and My team corner button; closing it restores
their normal behavior. Muted players keep a disabled chat input, and Njord rejects
their messages in that lobby, including after reconnects.

Shop background previews use a centered GPU spinner while decoding, then a
200 ms reveal or crossfade. Replacement captures the visible blend for rapid
selection changes; animation never repaints the interface canvas. Prepared
preview textures and source bitmaps are released on replacement or navigation.
Frey supplies eight backgrounds from the start and reveals the rest after a
challenge win for any main character in the scene. The reviewed cast and initial
selection live in `Common/shop.ts`. Existing background purchases stay available.

There is no general scene engine or Babylon dependency. `web` owns browser startup
and event forwarding. One dedicated [preparation worker](WORKERS.md) runs the
same Rust/Wasm package for model transforms, reusable artwork, filters and pixel
preparation. The live renderer, picking and browser-owned APIs stay in the host.
The retained `app` modules own the existing MenuModel, Redux, service middleware,
Twirp/Socket.IO, authentication iframe, storage/history and translations. Shared
contracts and replay decoding remain in `Common`; Njord remains authoritative.
The shared versioned socket codec restores readable application events from
compact keys, ordered batches and snapshot deltas. Reaction replies carry only
request IDs; unavailable calls require no client pass. Deploy the player,
spectator, benchmark and server codecs together and refresh existing tabs.

The [seasonal particle effects](SNOW.md) share bounded native gravity, pile
relaxation and one procedural GPU batch. Snow is available December 20–January 10;
pink sakura petals are available March 20–April 10. Each has a separate saved
setting to disable it. Effects run only on menu screens; gameplay, spectating
and replays clear their particles and release their renderer. Returning to menus
restores the saved preference. Zen and reduced motion also disable them.

All game art, audio, models, metadata, fonts and attribution files live in
`assets`, and public/PWA icons live in `public`. Cargo prepares the local GLBs
using this project's locked meshoptimizer dependency. The Vite bundle guard
rejects Babylon packages.

Character declaration MP3s are normalized to −21 LUFS integrated loudness
(within 0.1 LU) with at least 1.5 dB of true-peak headroom. Normalization uses
constant gain and high-quality MP3 encoding, preserving decoded sample counts,
sample rates and channels. Playback applies the ordinary voice-volume control.
After replacing or adding declaration audio, run
`node Skadi/scripts/measure-voice-levels.mjs --normalize` with FFmpeg installed.
Already normalized files are retained without re-encoding. Run without the flag
to verify and refresh `assets/characters/voice-levels.json`; the report is used
by asset checks, not playback. Checks verify hashes, coverage, loudness and peaks.

The development `/declaration-preview` page offers Play speech for each seat,
including standard, alternate-outfit and Eidolon voices. Speech uses the game's
normalized recordings, and a new preview stops the previous speech. Draw has
no recording. Background music starts from its checkbox and loops the game track.
Speech and music sliders start at saved volume levels, then apply only to this
preview; saved game settings remain unchanged. The table stays disconnected and
ignores gameplay input.

The separate [asset license notice](public/ASSETS-LICENSE.txt) grants CC-BY-SA-4.0
for Pantheon-created media and preserves the bundled tile art's GPL and Alice's
OFL terms. It includes the full license texts and is served and cached offline
with the app.
Vite rasterizes every SVG asset to a transparent PNG at twice its authored size,
including in development. Content-hashed PNG URLs retain normal media caching;
Rust keeps the original logical names. Editable SVG sources stay in `assets`.
The rasterizer runs only in the build server, and production rejects leftover SVGs.

The browser/Wasm bridge sends asset URLs once and a JSON state projection when
menu or table state changes. Pointer coordinates/frame times are scalars; commands
cross back only when present. Navigation and scene/UI revisions use small native
signals without serializing diagnostic state each frame. JSON requires UTF-8
conversion, a memory copy and parsing. Worker images transfer as owned
ImageBitmaps; model buffers transfer and then copy into main Wasm. Tile GPU
uploads use typed views into Wasm memory. Browser calls, texture
uploads and native decoding still cost time; a rewrite alone proves no FPS gain.

## Fenrir conformance checks

Run the original browser assertions against the Rust development service:

```sh
./run task Fenrir run skadi --no-deps --workers=1 --retries=0
bash Skadi/tests/multiplayer.sh
bash Skadi/tests/character-challenges.sh
bash Skadi/tests/messages.sh
bash Skadi/tests/shop.sh
bash Skadi/tests/pwa.sh
```

The first command runs deterministic scenes, menus and real-service flows.
The remaining runners enable cases that otherwise skip without their fixtures.
They use development containers through `./run` and clean up their own fixture
batches and temporary listeners. Extra Playwright arguments are forwarded.
The PWA runner builds static development output with the real service worker
and uses disposable internal listeners; it does not change proxy routes.
Keep browser runs sequential and leave the served source unchanged during a run.

## Browser checks

Build development output first. These checks use the host's Node/Chromium and
Fenrir's Playwright installation. Set `CHROMIUM` if its bundled browser is absent.
They map Pantheon hostnames to loopback independently of `/etc/hosts`.

```sh
CHROMIUM=/usr/bin/brave ./Skadi/tasks.sh browser
CHROMIUM=/usr/bin/brave SKADI_RUST_COMPOSE=1 ./Skadi/tasks.sh browser initial-deal replay guest
./Skadi/tasks.sh parity
```

`browser` covers menus, actions, replay, audio/settings, WebGL recovery, offline
reload and Zen exclusions. Pass names to select cases. `guest` creates a local
guest session; `round` starts an AI game and checks reconnection/automation.
`parity` compares all Common replay fixture positions through the container runner.
Native tests retain [captured effect geometry and shadow masks](tests/fixtures/README.md),
and Fenrir checks all meld layouts against fixed captured tile matrices. These
checks run independently of the retired renderer and its container.
Captures/reports stay in ignored `test-results`.

Open `/?preview=initial-deal` or `/?preview=late-round` for table fixtures,
`/?preview=home` for a menu, `/replay/<uuid>` for replay and `/watch/<id>` for
spectating. Preview routes are enabled only in development builds. The root route
uses the configured services for real sign-in and play. `./Skadi/tasks.sh serve`
starts an optional ephemeral standalone preview of `dist`.

See [rendering conformance](CONFORMANCE.md) for restored features, comparison
methods and remaining visual differences. Fenrir exercises full scored sessions,
registered event access and history, reconnects, gifts, challenges, purchases,
and offline behavior. Standard media retains the existing CacheFirst policy,
and Zen keeps its resource exclusions.

API data loads retry transient network/HTTP failures eight times with exponential
backoff from 50 ms (through 6,400 ms). The UI receives only the final failure.
Ticket purchases/draws and outfit contributions retain their original request ID;
message and achievement claims use their existing one-time receipts. Explicit
selections and already-owned purchases are also repeatable. Authentication errors,
invalid requests and cancellation finish immediately. Login/account creation and
coin refills are not automatically repeated.

Mail uses envelope icons for its menu button and empty pane. Its header shows
“Server notifications and messages” at the right, vertically centered with the
title, including before selecting a letter.
The selected letter, its gifts and the claim button share one scrollable pane.
Wheel, touch dragging and keyboard focus keep the complete letter reachable in
short landscape windows without moving the message list.
Settings offers **Log out** outside active games. Leaving a matchmaking queue
uses the existing leave confirmation. Signing out clears Pantheon credentials
and returns to login with a fresh client. Saved guest identities remain available
through **Play anonymously**, with automatic guest sign-in suspended after logout.
Tournament prize messages have no expiry before claiming. The claim response
starts their seven-day deadline. Skadi immediately reschedules its inbox timer
from that response, including when a message's deadline changes after opening.

The sticker picker shows complete current sets in an adaptive grid of up to five
columns and five rows, using the existing 96-pixel cells. Larger future catalogues
keep bounded scrolling. The drawer remains above the hand; its animation damage
region includes the expanded panel and tab and stays below one third of the canvas.

Achievement families retain every unlocked tier, including unclaimed rewards,
and show only the next unfinished target. The server supplies stable family IDs;
older profile responses without them keep all tiers visible. Reward claiming
does not advance or hide a tier.

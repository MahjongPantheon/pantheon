# Character stickers

Production packs contain the **346 explicitly approved stickers** for 19
characters, selected on 7 December 2026. The root [manifest](manifest.json) is the
pack index. Each character has `atlas.avif` and `manifest.json` in its own folder.

Every manifest entry has a stable candidate ID, reaction label, source set,
`main` or `bond` outfit, and a 256×256 pixel rectangle. Pack counts vary with the
approved selection. Dropped candidates and unused atlas cells are absent from
the inventory; unused cells are transparent.

Atlases use genuine alpha, white outlines, at least 8 transparent pixels inside
each cell, 10-bit YUV 4:2:2, and these exact encoder arguments:

```sh
avifenc -j 2 -d 10 -y 422 --min 24 --max 24 --minalpha 24 --maxalpha 24 input.png output.avif
```

Source extraction excludes thin boundary fragments belonging to neighboring
stickers before resizing. Complete independent hearts, stars and other reaction
props are preserved. Consumers should sample within each declared cell's pixel
rectangle and avoid texture filtering across cell boundaries.

The final pass cleaned edge fragments in 33 stickers and repaired 56 borders
that touched a source crop. Wider crops recover the original contour where it
exists; missing white strokes are rebuilt from the silhouette, as explicitly
approved by the user. Faces, outfits, poses and stable sticker IDs are retained.

The approval document, source fingerprints, cleanup report, validation and
decoded AVIF review sheets are under
[`Skadi/design/stickers/release/2026-12-07`](../../design/stickers/release/2026-12-07/README.md).
Original masters, dropped candidates and prompts remain under
[`Skadi/design/stickers`](../../design/stickers/README.md). Earlier Akane trial
exports are archived there under `female7/legacy-exports/pre-selection`.

Rebuild with Pillow and libavif from the repository root:

```sh
python3 Skadi/design/stickers/export.py prepare --selections Skadi/design/stickers/release/2026-12-07/selections.json --release 2026-12-07
python3 Skadi/design/stickers/export.py install --release 2026-12-07
```

The `emotes_reference` folder contains drawing references and is excluded from
the production pack index.

The in-game picker uses the current character's approved main stickers and adds
bond stickers when that character's outfit has been unlocked, even if it is not
equipped. Njord validates sends and records the same reactions for spectators
and replays. Reactions animate independently of the table (100 ms in, 2 seconds
visible, 100 ms out); a new reaction replaces that player's previous reaction.

The picker slides from the right edge with its toggle, using a borderless 3×3
viewport of 96-unit stickers. It has no title, outer padding or close button;
click the toggle again or press Escape to collapse it. Clicking any sticker
sends it immediately, without selection. Shown reactions have a 24-unit gap
from the avatar and share its shadow settings.

After replacing production packs, regenerate the shared catalog used by both
services with `node Skadi/scripts/build-sticker-catalog.mjs`, then format
`Common/stickerCatalog.ts` through the container runner. The catalog test checks
it against all production manifests.

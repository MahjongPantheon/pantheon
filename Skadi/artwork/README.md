# Editable tile artwork

Open either editable atlas in an SVG editor:

- [FluffyStuff](tile-values-fluffystuff.svg), the source of the aligned game AVIF.
- [WarL0ckNet](tile-values-warlock.svg), the source of the WarL0ckNet game AVIF.

Both files are self-contained vector artwork: paths, circles, ellipses and groups.
They have no bitmap images, external resources or linked clones.

The **Artwork** layer contains 34 independent groups named `00 MAN_1` through
`33 CHUN`. Enter or ungroup a tile to select its paths and shapes. Copies of
repeated elements have been expanded so editing one copy does not change others.
The named Haku group is intentionally empty.

The locked **Guides** layer shows blue 200 × 300 artwork borders, dashed padding
borders and tile labels. The locked **Preview background** layer makes transparent
artwork easy to see. These layers can be toggled in the editor. Keep their IDs
`guides` and `background` when renaming layer labels.

The page is 1856 × 1660 px with eight columns, five rows and 16 px padding around
each artwork cell. Its geometry and tile order match the game atlas. The initial
import fitted the source artwork uniformly into each cell to preserve proportions:
300 × 400 for FluffyStuff and 320 × 446 for WarL0ckNet.
Keep the page size and cell positions when editing.
The game export clips each artwork cell to its blue border, keeping the surrounding
padding transparent even when an edited mark extends past that border.

Save edits directly to the SVG. For the FluffyStuff source, regenerate the aligned
**FluffyStuff** game atlas after saving (the former Photo layout option):

```sh
./run exec Skadi node web/aligned-tiles.mjs --write
node Skadi/web/compress-tile-atlas.mjs aligned Skadi/test-results/tile-values-aligned.png
```

The first command stages an ignored PNG with both helper layers hidden. The second
encodes `assets/tiles/tile-values-aligned.avif`. Compression runs on the authoring
host with libavif's `avifenc` installed. It uses the character/background baseline:
10-bit YUV 4:2:2, quantizer 24 for both color and alpha:

```sh
avifenc -j 2 -d 10 -y 422 --min 24 --max 24 --minalpha 24 --maxalpha 24 input.png output.avif
```

For the WarL0ckNet source, regenerate its separate game AVIF:

```sh
./run exec Skadi node web/export-vector-tiles.mjs test-results/tile-values-warlock.png artwork/tile-values-warlock.svg
node Skadi/web/compress-tile-atlas.mjs warlock Skadi/test-results/tile-values-warlock.png
```

This updates only `assets/tiles/tile-values-warlock.avif`. Warl0ckNet S (Original)
and FluffyStuff remain available in Settings alongside Warl0ckNet. Neither exporter rewrites the
editable SVGs, and the guide-preview generator also leaves them untouched.
The compressor records source PNG and AVIF hashes in `tile-encodings.json`, so tests
detect edited SVGs that have not been exported. Runtime assets contain only AVIFs;
temporary PNGs stay in the ignored `test-results` directory. The original lossless
raster atlas remains in Git history before the AVIF conversion; its per-cell
fingerprints remain in `tile-atlas.json`.

Export an ink-only transparent PNG with both helper layers automatically hidden:

```sh
./run exec Skadi node web/export-vector-tiles.mjs test-results/tile-values-fluffystuff.png
```

The output destination is explicit. The command above creates a preview in the
ignored test-results directory and leaves the game AVIFs unchanged. In a graphical
editor, hide **Guides** and **Preview background**, then export the entire page at
1856 × 1660 px with a transparent background.

To export the alternate WarL0ckNet source, pass its filename explicitly:

```sh
./run exec Skadi node web/export-vector-tiles.mjs test-results/tile-values-warlock.png artwork/tile-values-warlock.svg
```

This preview command leaves the game AVIFs unchanged.

## FluffyStuff source and license

The vector artwork comes from [FluffyStuff/riichi-mahjong-tiles](https://github.com/FluffyStuff/riichi-mahjong-tiles),
[revision `26e127ba2117f45cdce5ea0225748cc0cfad3169`](https://github.com/FluffyStuff/riichi-mahjong-tiles/tree/26e127ba2117f45cdce5ea0225748cc0cfad3169).
The imported sources are `Regular/Man1.svg`–`Man9.svg`, `Pin1.svg`–`Pin9.svg`,
`Sou1.svg`–`Sou9.svg`, `Ton.svg`, `Nan.svg`, `Shaa.svg`, `Pei.svg`, `Haku.svg`,
`Hatsu.svg` and `Chun.svg`. The initial import retained their geometry and paint,
expanded clones, removed unused editor definitions and made IDs unique. The
atlas includes subsequent hand edits to its artwork and placement.

Upstream's [license](https://github.com/FluffyStuff/riichi-mahjong-tiles/blob/26e127ba2117f45cdce5ea0225748cc0cfad3169/LICENSE.md)
states:

> This work is in the public domain. For more information, visit https://creativecommons.org/publicdomain/zero/1.0/.

The linked `tile-values-original.guides.svg` and `tile-values-aligned.guides.svg`
files are previews of the existing game AVIFs. The FluffyStuff and WarL0ckNet SVGs
are the separate editable vector sources.

## WarL0ckNet source and license

The alternate atlas uses the glyph-only SVGs from
[WarL0ckNet/tile-art](https://github.com/WarL0ckNet/tile-art), pinned to
[revision `72bc9f6d29f86cf2c9f516462fb34121f8b82d5d`](https://github.com/WarL0ckNet/tile-art/tree/72bc9f6d29f86cf2c9f516462fb34121f8b82d5d).
The sources are `simple_images/1man.svg`–`9man.svg`, `1pin.svg`–`9pin.svg`,
`1sou.svg`–`9sou.svg`, `tan.svg`, `nan.svg`, `xia.svg`, `pei.svg`, `hatsu.svg`
and `chun.svg`. Haku is an empty named tile group. The initial import retained the
source geometry and paint, with all symbol/use references expanded into independent
groups and paths and one uniform placement transform per tile. The atlas includes
subsequent hand edits to its artwork and placement.
The undefined tile-body placeholder in upstream `8sou.svg` is omitted.

Upstream credits raster drawings by Martin Persson, an unknown vectorization
author, and refinements by WarL0ckNet. This artwork retains
[GNU GPL version 3](https://github.com/WarL0ckNet/tile-art/blob/72bc9f6d29f86cf2c9f516462fb34121f8b82d5d/LICENSE).
The full GPL text is also included in [the asset license file](../public/ASSETS-LICENSE.txt).

# Editable tile artwork

Open [tile-values-fluffystuff.svg](tile-values-fluffystuff.svg) in an SVG editor
to edit tile elements. The file is self-contained vector artwork: paths, circles,
ellipses and groups. It has no bitmap images, external resources or linked clones.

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
import fitted 300 × 400 artwork uniformly into each cell to preserve proportions.
Keep the page size and cell positions when editing.
The game export clips each artwork cell to its blue border, keeping the surrounding
padding transparent even when an edited mark extends past that border.

Save edits directly to this SVG. It is the source of the aligned **Photo layout**
game artwork. Regenerate its PNG after saving:

```sh
./run exec Skadi node web/aligned-tiles.mjs --write
```

This updates `assets/tiles/tile-values-aligned.png`, hiding both helper layers,
and never rewrites the SVG. The guide-preview generator also leaves this SVG
untouched.

Export an ink-only transparent PNG with both helper layers automatically hidden:

```sh
./run exec Skadi node web/export-vector-tiles.mjs test-results/tile-values-fluffystuff.png
```

The output destination is explicit. The command above creates a preview in the
ignored test-results directory and leaves the game PNGs unchanged. In a graphical
editor, hide **Guides** and **Preview background**, then export the entire page at
1856 × 1660 px with a transparent background.

## Source and license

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
files are previews of the existing game PNGs. The FluffyStuff SVG is the separate
editable vector source.

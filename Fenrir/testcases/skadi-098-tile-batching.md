# SKADI-098: Tile batching with a crowded table

Open the development scene harness with its frame recorder. Capture an idle
opening table, then load `late-round`: four rivers of 17 distinct physical tiles,
14 local hand tiles and 39 concealed opponent tiles. Verify all 121 tiles remain
visible, including all 68 river tiles.

Move the real pointer over local tile 4. Only public tiles 5, 6 and 7 should be
highlighted, and leaving the table should clear the highlight. Capture at least
ten frames in the opening, late-round and hovered layouts. When the WebGL
implementation supports instancing, require fewer than 60 draws per opening
frame and fewer than 80 per crowded/hovered frame. These structural budgets
detect lost instance batching without imposing a hardware-dependent FPS target.

The browser case saves a crowded-table screenshot and frame metrics. Companion
scene cases cover locked tiles, dora and red fives, draws, fading melds, discard
flights, focus restoration, results and replay views. Unit tests cover source
sharing, per-tile picking, material/style isolation, interrupted fades and scene
ownership while a replacement replay loads.

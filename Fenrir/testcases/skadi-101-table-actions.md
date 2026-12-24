# SKADI-101: Large colored table actions fit together

Run the SKADI-101 case in `skadi-scene.spec.ts` against development Skadi.

1. Offer Ron, Chi, Pon and Kan together after another player's discard. All four
   actions and Pass are visible and usable in three centered rows in the free
   lower-right table area, with at most two actions per row. Extra rows grow upward.
2. Check 1280×768, 960×720, 640×480 and 844×390 viewports. The action block is
   fully inside the canvas, evenly spaced and clear of the player's avatar and
   nameplate, including a long player name. The decision clock stays to the right
   of every row and above the right end of the hand. Capture each layout.
3. Check the original green Pon, blue Chi, orange Ron, pale yellow Kan and gray
   Pass backgrounds, with large contrasting labels. Click Pass with the browser
   pointer and verify exactly one outgoing pass.
4. Offer Tsumo and Draw on the own draw and check their yellow/gray backgrounds.

Unit tests exercise all five available actions, table layout bounds and the
marked lower-right area. Kit painting tests verify colored fills and contrasting
labels through hover/press, plus the shared disabled style.

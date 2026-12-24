# SKADI-067: Thirteen-sided Kokushi wait layout

Show all thirteen Kokushi waits in a discard-hover preview and in exhaustive-draw
panels at every seat. Cards wrap into rows of 3, 3, 3, 3 and 1, with the final card
centered. No card is clipped. No popup has a visible title. Hover cards retain
their yakuman labels and copy counts; draw panels show only tile faces. All four
draw panels fit inside the canvas without overlapping each other or covering
the top and bottom revealed hands.

Run `./run task Fenrir run skadi-scene.spec.ts --grep SKADI-067 --project=chromium --workers=1 --retries=0`.
The test saves `kokushi-hover-waits.png` and `kokushi-draw-waits.png`.

# SKADI-066: Waits beside exhaustive-draw hands

Declare an exhaustive draw with four tenpai hands. After the hands open, each
has a canvas wait panel between it and the table center. All four panels stay
inside the canvas, display tile faces only (no title, han or copy counts), and
remain visible for the hand reveal. Results stay hidden until that reveal ends;
then the panels disappear. Starting another round leaves none.

Run `./run task Fenrir run skadi-scene.spec.ts --grep SKADI-066 --project=chromium --workers=1 --retries=0`.
The test saves `exhaustive-draw-waits.png`. Unit tests cover public-only hand
selection, result snapshot preservation, no-yaku/yakuman values, and copy counts
for Chi, Pon, every Kan, red fives and claimed discards.

# SKADI-082: Touch scrolling in canvas lists

1. On a small landscape touch display, open Played rounds in a replay with enough
   rounds to scroll.
2. Swipe upward over round rows. The list follows the finger without selecting a
   round or closing the window. Further swipes stop at the bottom.
3. Swipe downward. The list moves back and stops at the top.
4. Cancel a touch gesture. The list remains open without seeking.
5. Tap a round. The window closes and playback seeks to that round's opening deal.

Implemented in `tests/skadi-replay-rounds.spec.ts` with real Chromium touch input
at device scales 1 and 2. The shared canvas input handler also supports menu,
chat, character and declaration scroll areas. Result yaku fit on screen without
scrolling. Unit tests cover the tap threshold, cancellation, multiple fingers,
blocked controls and scrollbar input.

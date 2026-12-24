# SKADI-079: Replay round list

Open a completed replay with a multi-ron, tsumo, exhaustive draw, abortive draw
and repeated round number with a different honba count.

1. Enable all hands and the wall, change the viewed player, start playback, then
   open Played rounds. Playback pauses and underlying navigation is disabled.
2. Check that each entry shows its round, honba count and outcome. Ron shows every
   winner with their own yaku and the discarder. Tsumo shows the winner and yaku.
   Yaku follow the results screen's order, with dora bonuses last. Both types of
   draw show no winner.
3. Clicking outside the dialog leaves the replay position unchanged. Escape and
   Close return to the same position, with playback paused.
4. Select the repeated round with one honba. The dialog closes and the replay
   restores that entry's opening deal, retaining view, hands and wall settings.
5. Tab to an off-screen entry and press Enter. Scrolling exposes the focused row
   and navigation restores its opening deal.
6. Open the list from round results and final session results. Selecting a round
   returns to its opening deal from either screen.

Implemented in `tests/skadi-replay-rounds.spec.ts`; captures the list for visual
inspection and checks browser errors in the primary navigation flow.

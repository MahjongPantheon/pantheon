# SKADI-079: Replay round list

Open a completed replay with a multi-ron, tsumo, exhaustive draw, abortive draw
and repeated round number with a different honba count.

1. Enable all hands and the wall, change the viewed player, start playback, then
   open Played rounds. Playback pauses and underlying navigation is disabled.
2. Check that each entry shows Japanese wind kanji and a number beside the honba
   icon and count. The outcome sits below these in the first column. Winners and
   han/fu occupy the second column, with each Ron winner on a separate sub-row
   and the discarder in parentheses. Each winner's yaku list occupies the next
   line. Fu appears only from five han onward. The same second column lists
   exhaustive-draw names after Tempai:, All tempai, All noten or Abortive draw.
   The header contains no tracked nickname or point-change caption, and the table
   has no column-title row or point-change fields. Check long names and translated
   labels on a narrow landscape screen.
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

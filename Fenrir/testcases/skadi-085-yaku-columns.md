# SKADI-085: Yaku fill two columns in order

1. Display synthetic winner pages with one, three, six, seven, twelve, thirteen
   and eighteen yaku.
2. The layout always reserves two columns. Six or fewer entries stay in the left
   column, leaving the right empty. Entries fill the left column top to bottom
   before continuing in the right. Twelve entries fit without scrolling. The
   right column starts half a font height below the left.
3. More than twelve entries use smaller fonts and row spacing, filling the first
   column before continuing in the second. Every entry fits without scrolling.
4. Names and han/yakuman values have separate space and remain within the yaku
   panel, including at a small landscape viewport. Sequential reveals complete.
5. A mixed yaku list reveals and fills columns in this order: riichi, ippatsu,
   menzentsumo, tanyao, pinfu, iipeikou, yakuhai, other yaku, then dora, ura dora
   and aka dora. The first revealed entry is riichi. Unit tests also cover double
   riichi and every round wind, seat wind and dragon.
6. Resize the canvas while a two-entry result is visible, then show a four-han,
   40-fu result with Honitsu, Dora and Aka dora. Check the rendered text in the
   last row. Both “1 han” labels must be fully visible and the same height.

Implemented in `tests/skadi-scene.spec.ts`. Actual canvas control geometry checks
both column boundaries; screenshots capture the small layouts with long names
and double-yakuman values, including a dense eighteen-entry list. SKADI-017 also
checks multiple winner pages and their confirmation sequence with the compact
layout.

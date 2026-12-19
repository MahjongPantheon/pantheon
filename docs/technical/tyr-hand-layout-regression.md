# Tyr double-ron horizontal overflow

Investigated on 19 December 2026 against `73536121e`.

## Reproduction

1. Open a session in Tyr at a phone-sized viewport (393 CSS pixels wide).
2. Add a round, choose Ron, select two winners and one discarder, then continue
   to yaku selection.
3. The yaku screen becomes wider than the viewport. The right-hand controls are
   clipped, and the screen can scroll horizontally.

The automated reproduction uses real Frey accounts and a Mimir tournament
session, Russian labels, and aggregated yakuhai, matching the reported screen.
The layout problem also affects triple ron. It does not depend on iOS safe-area
insets: it reproduces in an ordinary browser viewport.

## Introduction and cause

Commit [`73536121e`](https://github.com/MahjongPantheon/pantheon/commit/73536121e42fa05d1bb2743904b916daf95b40e2)
(16 December 2026, `fix iphone scrolling`) changed
`Tyr/app/components/pages/Hand/Hand.module.css` from normal block layout to a
two-row grid to keep navigation visible above iPhone safe areas. It constrained
the rows with `minmax(0, 1fr)` but left the column implicit.

The implicit column's automatic minimum takes the tabbed carousel's intrinsic
width into account. With multiple winner slides, that minimum can exceed the
phone's width. The grid and its bottom navigation then widen together. The
outer app hides horizontal overflow, but its inner screen remains scrollable;
this clips the controls and permits the sideways movement in the report.

The fix sets `grid-template-columns: minmax(0, 1fr)` on the hand screen. This
keeps the existing vertical safe-area layout and lets the carousel fit the
available width. The intentional horizontal swipe between winner tabs remains
inside the carousel.

## Historical verification

On the same real double-ron screen, replaying the three affected CSS modules
from the parent commit removes the horizontal overflow. Restoring the regressed
styles and adding only the explicit column constraint also removes it.

| Browser engine | Viewport | Regressed content width | Parent styles | Fixed styles |
| --- | --- | --- | --- | --- |
| Chromium | 393px | 542px | 393px | 393px |
| WebKit | 393px | 541px (rounded) | 393px | 393px |

This isolates the source regression to `73536121e`. Deployment timestamps and
the first deployed release containing that commit were not verified.

## Regression protection

The original UI-007 browser test exercised only tsumo, with one winner tab, and
checked vertical overflow. Unit tests use jsdom and mock the carousel, so they
do not establish browser layout correctness.

UI-007 now independently exercises tsumo and single/double/triple ron, both
yakuhai modes, and Russian labels. Each scenario covers portrait PWA safe areas,
landscape PWA safe areas, and an ordinary browser viewport. It checks horizontal
and vertical screen overflow, every winner's yaku list, all navigation controls,
fu/dora selectors, vertical touch scrolling, and returning through the tabs.

Run the browser regression from the root with:

```sh
./run e2e dev tests/tyr-layout.spec.ts --retries=0
```

Container checks are `./run lint Tyr Fenrir` and `./run test Tyr`. UI-007 uses
Chromium's touch and safe-area emulation; the historical width comparison also
ran in WebKit. Physical iPhone Safari and Home Screen checks remain manual, as
described in [UI-007](../../Fenrir/testcases/ui-007-tyr-yaku-safe-areas.md).

Validation results on 19 December 2026:

- UI-007: all four scenarios passed, covering 12 outcome/viewport combinations,
  with retries disabled.
- SMOKE-005: the complete 46-round local session passed, including double ron
  and matching final results in Tyr and Sigrun.
- Tyr: all 485 unit tests passed; all four coverage thresholds remained above 85%.
- Tyr and Fenrir: lint, formatting, and type checks passed.
- Historical width comparison: parent and fixed styles passed in Chromium and
  WebKit; regressed styles reproduced the overflow in both engines.

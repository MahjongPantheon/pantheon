# Loading progress and game controls

## Resource progress

The loading percentage counts completed work rather than elapsed time or estimated
download bytes. Each bundled image includes decoding; each model includes its
relative buffers/images. Font loading is counted as well. Optional resource
failures settle their slot so they retain the existing nonblocking behavior.
Subscribers share the page's cached preload and receive its current progress.

Table loading also counts the actual scene resource tasks, the font, object/HUD
preparation and material readiness. It cannot reach 100% before the scene is ready.
Replay and watch entry screens use the same progress indicator while preloading.

Validation: the focused progress/model tests passed (5 tests), and Chromium
SKADI-065 passed both held-resource/reuse and missing-artwork scenarios. The
browser test checks an intermediate percentage, then releases one held portrait
and observes progress increasing while the other still blocks completion.
Skadi's full suite passed (512 tests); Skadi and Fenrir lint, format and type
checks passed in their development containers. The loading screenshot was
visually checked at 1100×800.

## Hover lift

The pointer-over lift now takes 75 ms instead of 150 ms. Pointer-out retains its
150 ms return. The shared hand interaction covers live play, watch and replay.
The regression checks actual Babylon interpolation on constant 16 ms frames for
both playable and read-only hands, including returning to the resting position.
Validation: all 78 hand tests and Skadi lint, format and type checks passed.

## Table actions

Following the user's marked screenshot, live actions occupy x=776–1040 above
the lower-right end of the hand in the logical 1280×768 frame. Up to two buttons
fit per row, making three centered rows for five actions; rows grow upward from
y=646 to keep the hand clear. Buttons use 128×64 hit areas (larger in area than
the original 136×50) with labels increased from 20 to 28 units and 8-unit gaps.
Long own-player nameplates extend left as needed while actions are shown.

The HUD previously ignored its color argument. It now uses the original RGBA
action colors. Kit buttons expose hover/pressed backgrounds and label color so
actions keep their color during interaction and use dark ink on light fills.
Other kit controls retain the theme defaults and shared disabled behavior.

Validation: all 524 Skadi tests passed against the final implementation. Root
`./run lint` passed all 39 service checks; Fenrir lint, format and types also
passed. Chromium SKADI-101 passed with five actions at all four viewports,
including a long own-player name, pointer Pass activation and Tsumo/Draw colors.
The 1280×768 and 844×390 layouts were visually checked against the marked area.
SKADI-090, all three SKADI-033 cases and SKADI-012 passed. SKADI-072 passed at
both pixel ratios and SKADI-049 passed during the earlier broader regression
run; their replay/nameplate behavior is unchanged by the final placement.

The broader browser run exposed a stale SKADI-090 exit-size assertion (42×42;
the existing shared icon button has been 48×48). Updated the assertion. The
older SKADI-033 automation border-width assertions also reflected a pre-kit
style; replaced them with semantic pressed-state assertions.

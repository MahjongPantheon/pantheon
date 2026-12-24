# SKADI-081: Scrolled round rows remain painted on hover

1. Open Played rounds in a replay with enough rounds to scroll.
2. Tab to the last round, bringing later rows into view.
3. Move the pointer between the visible rows. All row backgrounds and contents
   remain rendered, including rows beside the hovered entry.

Implemented in `tests/skadi-replay-rounds.spec.ts`. The check reads pixels from
the actual round-list GUI canvas to detect erased backgrounds; control visibility
alone would still report the disappearing rows as visible. Screenshots capture
the scrolled list before and after moving the pointer.

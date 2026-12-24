# SKADI-094: Character cards remain painted during selection and hover changes

1. Open Your team with the full collection. Check the second character and
   delay the save. Only that character is checked, and the third checkbox keeps
   its original fill throughout the save.
2. Click the first card to preview it, then click it again to select it.
3. Scroll halfway down the three-column list and move the pointer between all visible cards.
4. Scroll to the bottom and repeat. Every card background and portrait remains visible,
   including cards beside the hovered entry.

Implemented in `tests/skadi-characters.spec.ts`. The regression reads pixels from
the actual Babylon menu texture to detect changing checkbox colors and erased
backgrounds that control visibility checks miss. Screenshots retain
both scrolled positions after hovering.

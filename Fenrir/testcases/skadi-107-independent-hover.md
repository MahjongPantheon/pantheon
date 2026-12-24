# SKADI-107: Independent tile hover during game animations

Hover a hand tile and hold the pointer still: its lift must persist after the
75 ms animation. Start another player's draw, then hover a different hand tile.
The new tile lifts while the draw continues; matching public tiles and dora
indicator highlights follow the new hover immediately. Clicking during playback
must not discard. After playback, the current tile stays raised until the pointer
leaves, with no remaining lift or matching highlights afterward.
Sorting must refresh the tile beneath a stationary pointer and leave pointer-out
events working for the refreshed tile.

Run `./run task Fenrir run skadi-scene.spec.ts --grep 'SKADI-107|SKADI-037|SKADI-005' --project=chromium --workers=1 --retries=0`.

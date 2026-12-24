# SKADI-083: Character portraits stay below the interface

1. Open a replay and inspect the actual Babylon layer stack. All four declaration
   portraits render after the 3D table, before every interface layer, including
   avatars/nameplates, dora, HUD actions, replay buttons and dialogs.
2. Switch the viewing player. The replacement scene preserves the same ordering.

Implemented in `tests/skadi-replay-rounds.spec.ts`. The check uses the scene's
render layers rather than control visibility, which would not detect portraits
covering avatars.

# SKADI-080: Window shades block underlying controls

1. Open Played rounds in a replay. Its close button is a cross icon with the
   accessible name Close round list.
2. Click the shaded location of the Settings gear, then close the round list.
   Settings remains closed and the replay position is unchanged.
3. Open Settings. Its top-right close button is a cross icon named Close settings.
4. Click the shaded locations of Played rounds and Next turn. Close Settings;
   neither the round list nor a replay step has been activated.

Implemented in `tests/skadi-replay-rounds.spec.ts`. SKADI-068 additionally checks
the menu Settings shade cannot focus the underlying email input, and exercises
settings and its close icon from menus, gameplay and results. Shared input unit
tests cover modal close events, visual stacking, wheel routing and keyboard focus.

# SKADI-100: Table surface selection

1. Open Settings from a menu and choose a fabric preview.
2. Open a table and confirm that it uses the saved fabric.
3. Open Settings and select each of the six previews in the character collection's
   three-column grid. Exactly one selection tick must be active. Each choice must
   save locally and immediately switch the table's actual image texture.
4. Close Settings and verify that the table uses the chosen fabric with its
   original colors and three repeats on both axes.
5. Reload, confirm the saved choice, and select another fabric using its tick.

Automated in `tests/skadi-scene.spec.ts`, using the real canvas pointer controls,
local storage and the scene harness's active material inspection. Screenshots
capture the preview grid and the blue table. The focused unit tests cover all
preferences, obsolete values, scene ownership and disposed settings subscriptions.

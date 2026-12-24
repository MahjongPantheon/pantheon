# SKADI-105: central draw announcement

The scene harness opens the hand for an abortive draw. After opening finishes,
central Draw artwork is visible during the three-second reveal hold. It clears
before the results dialog appears. The exhaustive draw-waits case also checks
that the same artwork is centered and clears with the wait panels.

Run `./run task Fenrir run skadi-scene.spec.ts --grep 'SKADI-066|SKADI-105' --project=chromium --workers=1 --retries=0`.

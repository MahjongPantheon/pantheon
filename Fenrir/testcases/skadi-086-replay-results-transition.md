# SKADI-086: Autoplay restores the next round in the existing replay scene

1. Enable Show wall and seek to an exhaustive draw's final position.
2. Open results with Next turn and confirm that table controls are hidden.
3. Start autoplay and wait for the next round, then pause.
4. Confirm that results close, table controls return and navigation moves back to its table position.
5. Confirm that the Babylon scene identity stays unchanged throughout the transition.

Run `./run task Fenrir run skadi-replay-rounds.spec.ts --no-deps --grep SKADI-086 --workers=1 --retries=0` against the development stack.

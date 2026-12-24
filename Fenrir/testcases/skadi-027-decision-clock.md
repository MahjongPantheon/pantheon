# SKADI-027: Player sees a decision clock and connection strength

## Purpose

Verify that only local decision requests count down, with fresh turn time for each request, and check the rendered clock and signal icon through clock skew and connectivity changes.

## Scope and preconditions

Skadi development scene harness and Chromium, with the development stack and Fenrir ready. No login or game socket is used.

## Test data

The initial deal has a 5-second turn, 20-second reserve, and a simulated server clock 60 seconds behind the browser. RTT changes from 80 to 450 ms.

## Steps and expected results

| Action                            | Expected result                                                                                |
| --------------------------------- | ---------------------------------------------------------------------------------------------- |
| Start the decision clock          | Canvas displays a large, shadowed 20+5 and four ascending signal bars.                         |
| Advance the browser clock         | Turn seconds reach zero first, then reserve drops to 18+0.                                     |
| Disconnect, wait, and reconnect   | Countdown continues to 15+0; zero bars become two bars without resetting time.                 |
| Switch to an opponent's decision  | Local timer disappears from the canvas and accessibility tree while the opponent's clock runs. |
| Request another local decision    | Clock reappears with a fresh five seconds and the same reserve.                                |
| Show action buttons, then choices | Clock stays above the hand, right of the actions and below the choices, through resizing.      |
| Exhaust the clock                 | Display reaches 0+0 and sends one timeout response for the current request.                    |
| Reveal a winning hand             | The next-round clock stays hidden until the results screen appears.                            |
| Exhaust a results clock           | Countdown sends one confirmation after ten visible seconds.                                    |

## Cleanup and isolation

Each test owns its browser page and clock. The harness creates no account or persistent game.

## Implementation and coverage

Implemented in [skadi-scene.spec.ts](../tests/skadi-scene.spec.ts), `SKADI-027: decision clocks keep counting offline and signal bars reflect measured latency`. Inspects actual GUI controls, colors, opacity, font size, shadows and rendered dimensions; server enforcement is covered by SKADI-028/029 and Njord's consecutive chi/pon request tests.

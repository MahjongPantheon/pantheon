# Table presentation recovery and final discards

Automated coverage: `tests/skadi-presentation-recovery.spec.ts`.

Use the development scene fixture and install the browser clock before navigation.
Wait for resources, then pause the clock and control presentation independently.

For exhaustive and abortive draws, suspend rendering, receive the final discard,
advance beyond its nominal flight duration, and receive the result before the
first discard frame. Resume rendering without a focus transition. The final
discard must fly and land before the draw announcement or results can appear.

For focus recovery, cover both a visible window losing focus and a hidden tab.
Receive multiple table updates and a current Ron decision while rendering is
suspended. Regain focus after five seconds. Before the next frame, the native
state must contain the latest rivers and decision, with no pending presentation.
The next frame must show settled tiles and enable Ron immediately.

The real-Redis multiplayer focus-recovery and first-click cases in
`tests/skadi-multiplayer.spec.ts` additionally cover authoritative state recovery,
unchanged server deadlines, and submitting the first action after refocusing.
The four-winds case uses four actual player sockets and checks that every player
receives the final discard before the abortive result, with all four rivers complete.

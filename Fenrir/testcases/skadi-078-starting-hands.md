# SKADI-078: Starting hands arrive in dealer-first 100 ms batches

## Purpose

Verify the actual table deals starting hands in order and blocks tile input until presentation finishes.

## Scope and preconditions

Use Skadi's development scene harness and Fenrir Chromium at 960 by 720. The fixture dispatches authoritative opening snapshots through Redux and the production presentation queue; no game server data is changed. Production builds skip this case.

## Steps and expected results

Repeat with each of the four seats as dealer:

1. Start a fresh round on the existing table. Previous hands clear.
2. Observe three clockwise passes from the dealer. Each seat receives four tiles per pass, reaching twelve tiles each.
3. Observe the final clockwise pass. The dealer receives two tiles together; each other seat receives one.
4. Check rendered frames. All sixteen batches appear in order, spaced about 100 ms apart, with presentation busy and picking disabled throughout. Local tiles retain their received order.
5. Await idle. Sorting runs only after all four hands are complete. The local dealer's last drawn tile stays separate on the right. The dealer has fourteen visible tiles and every other seat has thirteen. Hidden opponent hands stay concealed.

The browser clock is installed before startup and advanced in 16 ms frames, so timing checks do not depend on host rendering speed. Frame observations are attached to the browser report. Unit coverage additionally checks repeated snapshots, repeat rounds, immediate restoration, and the interval between handReady and the dealer draw. SKADI-032 checks that table scores remain unchanged during the three-second hand reveal and update when results appear.

## Implementation

[skadi-scene.spec.ts](../tests/skadi-scene.spec.ts), `SKADI-078: starting hands arrive in dealer-first 100 ms batches`.

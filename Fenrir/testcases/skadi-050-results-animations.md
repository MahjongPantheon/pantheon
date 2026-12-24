# SKADI-050: Review animated winner pages or skip their yaku reveals

## Purpose

Verify result pages fade in, reveal yaku in sequence, and allow early confirmation.

## Scope and preconditions

Skadi development scene harness and Chromium, using the actual table and overlay.

## Test data

Three Ron winners, with two, seven and two yaku entries, in a session-ending round.

## Steps and expected results

| Action                              | Expected result                                                                                |
| ----------------------------------- | ---------------------------------------------------------------------------------------------- |
| Open the first winner               | Page fades in over 200 ms. Yaku fade for 300 ms each, with 200 ms gaps.                        |
| Watch the yaku                      | The five-second countdown remains hidden until the last fade finishes.                         |
| Confirm the first winner            | The second winner page fades in.                                                               |
| Confirm during the next two reveals | Each winner closes immediately, without confirming the server's round gate.                    |
| Review payments                     | Payments fade in. The button reads Continue to results and enables after score redistribution. |
| Confirm payments                    | Exactly one round confirmation is sent.                                                        |

## Cleanup and isolation

The page owns its fixture state; no game socket or persistent data is created.

## Implementation and coverage

Implemented in [skadi-scene.spec.ts](../tests/skadi-scene.spec.ts), SKADI-050.
Unit tests also cover restored animation timing and the server's full results allowance.

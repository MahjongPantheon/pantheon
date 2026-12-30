# Little Sparrow turbo timer evaluation

T45 evaluates the chat request for shorter turns, including a proposed `0+5`
setting and concerns about connection latency. It does not enable a new mode.

## Recommendation

An optional **0+5 preset is technically feasible**. Introduce it first through
an explicitly selected event rule and a supervised event pilot, after implementing
the contract and validation work below. Keep the common lobby at **20+5**.
Do not introduce a shorter preset before measuring missed decisions and connection
behavior with 0+5.

Here, **reserve comes first**: 0+5 means no shared reserve and five seconds for each
actionable decision. It does not mean zero thinking time. Friendly rooms currently
inherit common-lobby rules; they have no independent timer selector. A room-specific
preset would require a separate room-rule extension.

## Current behavior

[The shared preset table](../../Common/onlineRules.ts) supplies the four current
presets; 0+5 is included below for comparison:

| Preset | Reserve per player per round | Time per actionable decision |
| --- | --- | --- |
| 60+20 | 60 seconds | 20 seconds |
| 30+10 | 30 seconds | 10 seconds |
| 20+5, default | 20 seconds | 5 seconds |
| 10+3 | 10 seconds | 3 seconds |
| 0+5, proposed | None | 5 seconds |

The reserve is shared across decisions in a round and refilled on the next deal,
including dealer repeats. A call or win choice gets its own base allowance, as
does the discard after chi or pon. Requests with no available action pass
immediately. A 0+5 preset therefore removes the reserve from the default timing;
its base allowance is longer than the existing 10+3 preset's three seconds.

[DecisionClocks](../../Njord/app/worker/LiveMatch/DecisionClocks.ts) already accepts
zero reserve. [LiveMatch](../../Njord/app/worker/LiveMatch/LiveMatch.ts) resolves
the event's timing through the shared table. Forseti's event selector and the
Sigrun and Skadi rule summaries also use that table. The supported wire values
are defined by [TurnDuration](../../Common/proto/atoms.proto).

## Five displayed seconds and the server deadline

The normal client countdown starts after the decision is ready to present. The
[native clock](../../Skadi/src/model.rs) acknowledges presentation once and emits
expiry at zero. The [client API](../../Skadi/app/backend/api/WebSocketApi.ts) then
sends the normal discard or pass for that request. The countdown is also bounded
by the original server expiry, so very late presentation cannot grant a new full
allowance.

The server independently prevents an absent client from stalling a session. Its
decision watchdog is **twice the combined base and remaining reserve**, measured
from request creation, with an additional grace allowance:

```text
watchdog duration = 2 × (turnMs + reserveMs) + graceMs
graceMs = min(1500, 250 + ceil(max(0, measuredRttMs) × 1.5))
```

Grace is fixed when the request starts. Presentation acknowledgements cannot
extend the watchdog. RTT is measured by the server, and socket input is timestamped
before it crosses Redis. See [Njord's clock documentation](../../Njord/README.md#decision-clocks-and-connection-quality).

Consequently, 0+5 would **not enforce a universal five-second server cutoff**.
A client that does not report expiry can reach the ten-second watchdog plus
grace. If a strict competitive cutoff is required, review that deadline policy
separately before describing the preset as strict blitz. Removing the watchdog
margin or RTT grace is not part of this recommendation.

Round-result timing is separate: five seconds per winner and payments page, plus
yaku reveals and score redistribution. Keep it unchanged so turbo decisions do
not shorten result reading or animations.

## Validation performed

A deterministic development-container probe instantiated the existing clock with
`{ turnMs: 5000, reserveMs: 0 }`, started a decision at timestamp 1000, and
acknowledged presentation at 1600. It confirmed zero reserve and a 5000 ms base
allowance for all four inputs:

| Server-measured RTT input | Watchdog duration from request creation |
| --- | --- |
| 0 ms | 10,250 ms |
| 100 ms | 10,400 ms |
| 500 ms | 11,000 ms |
| 2,000 ms | 11,500 ms, grace capped |

This verifies the clock calculation, not end-to-end playability. The probe used
an isolated process and did not change game data or runtime configuration. No
live RTT distribution, missed-decision rate or session-duration improvement has
been measured for this proposal.

## Work required before a pilot

1. Append a 0+5 value to `TurnDuration` without renumbering existing values, regenerate
   the protocol clients with `./run proto-gen`, and update the shared preset table.
   Validate Forseti selection, persisted event rules, Njord timing and the Sigrun
   and Skadi summaries together. Preserve existing defaults. Handle deployment
   compatibility explicitly: the current lookup defaults only the unspecified
   value, so an unknown preset can return `undefined` in an older consumer.
2. Keep presentation acknowledgement, server-measured RTT grace, socket ingress
   timestamps, request IDs, unavailable-action autopass and result durations.
   Preserve the existing reconnect and extra-tab policies; do not let either
   reset an active clock.
3. Add focused zero-reserve cases for draws, call/win reactions, discards after
   chi/pon, consecutive kans, late presentation, the grace cap, reconnects,
   multiple tabs and hidden-tab recovery. Run owning container checks and the
   real four-client timing flow, including slow and jittery transport.
4. Pilot an opt-in event and compare timeout-driven discards, missed call/win
   choices and session duration against 20+5 and 10+3. Record network conditions
   and distinguish intentional passes from timeouts before deciding whether to
   expose the preset more broadly.

The evaluation is complete; implementing and enabling the proposed preset remains
future work.

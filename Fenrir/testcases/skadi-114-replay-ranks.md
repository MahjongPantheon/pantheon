# SKADI-114: Replay results preserve recorded ranks and fill missing ranks

## Purpose

Regression coverage for T06: replay results must show a player's recorded rank,
using the current public rank only when an older Pantheon replay lacks it.

## Preconditions

Development Skadi, Mimir and Fenrir containers. Run:

```sh
./run task Fenrir run skadi-replay-ranks.spec.ts --project=chromium-isolated --no-deps --workers=1 --retries=0
```

The tests load complete replay fixtures through the real replay route and inspect
the rank labels painted in the round results. Public rating responses are isolated
protobuf fixtures and deliberately use a different order than the replay seats.

## Cases

1. Recorded ranks: all four stored ranks are displayed without a rating lookup.
2. Settlement metadata: missing player snapshots use the recorded pre-session
   ranks and RP. An explicit player snapshot takes precedence over settlement data.
3. Legacy Pantheon replay: only missing player ranks are requested. Stored Rookie
   wins over a current Grandmaster response. The Russian result reads
   **Начинающий**, with the other players' current ranks mapped by player ID.
4. Rank service unavailable: the replay still opens and retains its recorded rank.
5. External Tenhou replay: synthetic seat IDs never trigger a Pantheon rank lookup.

Njord's ReplayFiles unit tests cover capturing human ranks into new recordings,
preserving a preexisting snapshot, and retaining those fields through publication
and retry after consumer replacement.

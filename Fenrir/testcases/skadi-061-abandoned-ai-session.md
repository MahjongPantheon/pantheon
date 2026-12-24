# SKADI-061: Abandoned AI practice expires after 30 seconds

Run against the development stack with Frey, Njord and Skadi available:

```sh
./run task Fenrir run skadi-ai.spec.ts --grep SKADI-061 --project=chromium --workers=1 --retries=0
```

The case creates an ordinary account, starts AI practice, confirms readiness and
waits for a dealt hand. It closes the practice tab to disconnect the player's only socket,
waits 31 real seconds, then opens Skadi again. The player returns to the lobby and
can start a new AI session with a different match ID.

This verifies real Socket.IO disconnect propagation, the worker's absence timer,
reservation cleanup and subsequent matchmaking. Njord's unit cases check the exact
30-second boundary, multiple tabs, duplicate disconnects, reconnect cancellation
and unchanged four-human offline progression. A connected player who is merely
idle is governed by decision clocks, rather than this disconnect deadline.

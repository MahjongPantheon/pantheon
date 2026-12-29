# SKADI-061: Abandoned AI practice expires after 30 seconds

The deadline and fresh-match checks run in Njord with fake time:

```sh
./run task Njord test app/mocked_worker/BotMatch.test.ts
```

`BotMatch.test.ts` starts the real game engine, disconnects the human's tabs and
advances the clock to 29,999 and 30,000 milliseconds. The old session ends exactly
at the deadline and releases its player reservation, metadata and stored game.
Calling `createBotMatch()` for the same player then creates a different match ID,
reserves it and deals a new hand after readiness.

The suite also checks multiple tabs, duplicate disconnects, reconnect cancellation
and unchanged four-human offline progression. Fenrir's `skadi-ai.spec.ts` keeps
real login, matchmaking, bot turns, exit and reload recovery through the running
services. The duplicated 31-second browser wait is no longer part of CI.
A connected player who is merely idle is governed by decision clocks, rather
than this disconnect deadline.

# Tournament completion with a zero score

The reported test tournament (event 44) had all three tables finish in Njord,
but table 1's result remained in the acknowledged Redis import queue. Mimir
rejected it with “Invalid session scores”, so the session and tournament correctly
remained in progress until that import succeeded.

A player ended on exactly zero points. The generated protobuf binary map decoder
keeps that player's key but represents the omitted default scalar as `undefined`.
The import now interprets that retained entry as zero, while still rejecting an
absent player, extra keys and non-integer scores. Generated protocol code is unchanged.

Regression coverage passes the completed payload through the real binary encoder
and decoder before storing it, checks missing-player rejection, final standings,
idempotent delivery and the tournament's finished phase.

Validation: `./run lint Mimir` and `./run test Mimir` passed (1,078 tests; 12 skipped),
including the compiled production API checks. After the development watcher loaded
the fix, the existing retry queue imported table 1 and event 44 became finished.
No manual data edits were needed.

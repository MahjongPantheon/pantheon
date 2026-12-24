# SKADI-045: Restore the current table on focus

Verify that a background animation backlog cannot hide the current decision.
The real Redis multiplayer fixture deals four authenticated players a seeded hand.

1. Pause one player's rendering and mark its window inactive.
2. Send four legal discards through the normal socket path, passing optional offers.
3. Verify that the paused player has queued presentation work and a new decision.
4. Restore focus. Verify a fresh snapshot, the same scene, the exact current hand and
   rivers, an empty animation queue and no errors. The request and watchdog stay unchanged.
5. Discard through the restored canvas to check that its pending response is usable.

SKADI-095 pauses presentation across a win, confirmation and the following round,
then checks direct restoration without another deal animation or loading splash.
SKADI-096 freezes an active tile flight and verifies that focus cancels it without
late completion changing the restored river. Both retain the scene generation.
SKADI-097 completes and stops the owner while presentation is paused, then checks
that focus presents the cached final standings without another server request.
SKADI-062 checks this behavior in the actual application and records no Frey/Mimir
requests during its focus refresh; menu account refreshes remain covered by unit tests.

Run `bash Skadi/tests/multiplayer.sh --grep 'SKADI-045|SKADI-095|SKADI-096|SKADI-097'` from the root. The test closes
its contexts and owner; the script removes its isolated Redis namespace and listener.

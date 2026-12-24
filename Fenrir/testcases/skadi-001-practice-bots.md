# SKADI-001: Player starts a practice game with three policy bots

## Purpose

Verify that Play with AI starts a real four-player practice game, all bots take their turns, an exhaustive round advances to a new deal, and reload resumes the match.

## Scope

Skadi login, lobby and game UI; Frey authorization; Njord Socket.IO, Redis matchmaking, game consumer and bot participants.

## Preconditions

- The development stack runs and Fenrir can reach its development aliases.
- The browser is in landscape orientation; portrait view requires rotation.
- SKADI_URL and FREY_URL are configured. The account helper uses development registration or the explicitly configured e2e account endpoint.
- Each attempt starts in an isolated browser context. No existing event or queued match is required.

## Test data

| Input | Value or generation rule                                                |
| ----- | ----------------------------------------------------------------------- |
| Human | Unique ordinary account from createTestAccounts(request, 1) per attempt |
| Bots  | Match-local Eidolon 1, Eidolon 2 and Eidolon 3                          |
| Lobby | Common lobby 0                                                          |

## Steps and expected results

| Step | Action                                      | Expected result                                                                                                                                                                |
| ---- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | Log in and open Common lobby                | Play with AI is visible; lobbyEntered arrives through the socket.                                                                                                              |
| 2    | Click Play with AI                          | Three bot names and a canvas are visible; drawn tile in the canvas is enabled; a gameSnapshot arrives.                                                                         |
| 3    | Discard for three turns, passing calls      | Each bot sends three tileDiscarded actions; the human can act again; no scene errors occur. Reaction replies carry only request IDs; unavailable calls produce no client pass. |
| 4    | Discard/pass until round end, then continue | A new handReady arrives and the confirmation button disappears.                                                                                                                |
| 5    | Reload while the grace period is active     | The same match UUID is restored, Eidolon 1 remains visible, and the scene finishes loading.                                                                                    |

## Cleanup and isolation

The unique account remains as test data. Context teardown disconnects the human; the match cleans up after its 30-second grace period. No shared Redis data is flushed. The test is independent and does not inspect global mail output.

## Implementation and coverage

- Status: Implemented.
- Implementation: [skadi-ai.spec.ts](../tests/skadi-ai.spec.ts), `SKADI-001: Player starts a practice game with three policy bots`.
- Coverage limits: Real UI-to-consumer start, three turns through all bots, an exhaustive round and next deal, compact reaction references, suppression of redundant pass replies, scene errors, and reload recovery. Socket observation includes polling baselines and WebSocket upgrades. Prohibited declarations, stale requests, and the reconnect deadline also have focused Njord tests. This case does not prove a complete scored session or canvas selection of another tile.
- Proposed improvements: Human calls and a whole session through UI controls.

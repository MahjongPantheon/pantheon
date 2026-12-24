# SKADI-033: Player controls automatic play

## Purpose

Verify the automatic play popup, tile order, automatic response delays and setting resets.

## Scope and preconditions

Skadi development scene harness and Chromium, with the development stack and Fenrir ready.
The real table, HUD, Redux reducers, presentation queue and automatic-play controller are used;
the fixture transport records outgoing responses without a game socket.

## Steps and expected results

| Action                                      | Expected result                                                                                                                                    |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open a dealt table                          | Only sorting is on. Its row has a warm gold background. The popup has one frame and shadow, with thin dividers between rows.                       |
| Click the chevron twice                     | The left edge stays fixed as the stack expands to full labels and returns to initials. The chevron stays attached and the settings stay unchanged. |
| Disable sorting, discard a concealed tile   | The popup collapses and the drawn tile joins the end of the remaining hand without sorting.                                                        |
| Open both popups and receive a call offer   | Both stay open until the player passes, then both close.                                                                                           |
| Enable sorting                              | The remaining hand sorts immediately.                                                                                                              |
| Enable all options, then deal another round | Sorting stays enabled, winning and meld passing turn off, draw/discard stays enabled.                                                              |
| Enable draw/discard                         | No immediate discard; the drawn tile is sent once after one second following presentation.                                                         |
| Enable winning as well and offer Tsumo      | Tsumo is accepted instead of discarding. Unit coverage also checks Ron priority.                                                                   |
| Enable meld passing and offer calls         | Chi/Pon/Kan stay hidden; Pass is sent after one second. A simultaneous Ron remains available.                                                      |
| Disable an option or act manually           | Its pending automatic action is cancelled.                                                                                                         |

## Cleanup and isolation

Each browser case owns its page, local storage and clock. Unit tests additionally cover reload
persistence, disconnect/disposal cancellation, local kan refusal, furiten and exact timer boundaries.

## Implementation and coverage

Implemented by SKADI-033 and SKADI-039 in [skadi-scene.spec.ts](../tests/skadi-scene.spec.ts),
[the table preview](../tests/skadi-screen-preview.spec.ts) and Skadi's
`automaticPlay.test.ts` and hand-rendering unit tests.

# SKADI-068: Audio during menus and gameplay

Automated coverage: `tests/skadi-audio.spec.ts` (development stack).

1. Sign in with an ordinary fixture account. Check the bundled lobby
   track starts in a running browser AudioContext after user interaction.
2. Start real AI practice. The lobby track fades out for the greeting, then the
   gameplay track starts after Ready. Audio buffers contain sound, and both tracks
   match their bundled recordings' decoded lengths.
3. Check that Music, Effects and Character voices each have a button and slider
   on the same row. Switch each channel off and verify its slider stays disabled
   and keeps its value until switched back on. Check levels after reloading.
   Music stops after its fade. Enabling music restarts the gameplay loop.
   The settings gear is hidden on login and available on home, game and result
   screens. Its overlay blocks the underlying controls.
4. Open the scene harness with `?audio`. Initial hydration is silent. Discard a
   tile and simulate bot turns: four normal discard clips and four matching
   `draw.mp3` clips play, with playback fitted to the draw animation.
   Each draw starts at least 400 ms after the preceding discard's landing sound;
   the four turns remain in order despite immediate fixture responses.
5. Present call buttons twice for the same offer: only one matching `action.mp3` clip plays.
   Declare a pon and check one matching `meld.mp3` clip after presentation.
6. Show round results. Music fades to silence, with mute controls still visible.
   Load the next deal and check the gameplay loop starts again.
7. Show all six declarations for the selected human character and calls at all
   three bot seats. Each visible portrait starts exactly one matching recording,
   checked against the bundled clip's decoded duration and sample energy.
   Repeating the active announcement does not replay it. Change the human's
   selected character and check the next portrait uses the new voice.
8. Discard a dora tile, then restore the hand and change the indicators so the
   same tile is ordinary. Each landing plays exactly one matching `dora.mp3` or
   `tile.mp3` recording, checked against its decoded duration and sample energy.
9. Reveal Ron, Tsumo and multiple-Ron winning hands. `win.mp3` starts while the
   hands open, before results appear, and plays once per reveal group. Repeating
   results does not replay it. Draw and abortive-draw reveals stay silent.
   Ron and Tsumo declarations fade music to silence over 500 ms. Music stays off after the
   declaration clears, throughout the win sound, reveal and results, then
   restarts once at the next deal. Direct winning-result snapshots also stop it.
   Advance round/honba metadata while results are open, matching Njord's packet
   order. Music stays stopped for results and restarts when the next hand arrives,
   even though its round/honba values are already current.
10. With browser autoplay permitted, sign in and reload directly to the main
    screen. Lobby music starts without another interaction; entering Common lobby
    keeps the same playing source. Unit tests also cover blocked autoplay unlocking
    on pointer release/click, initially hidden pages and saved mute settings.
11. Declare Riichi locally. Gameplay music fades out over 500 ms and the preloaded
    `riichi.mp3` starts within 100 ms of the character voice ending, at full music
    volume without a fade in. Another player's Riichi keeps that same loop playing
    without a fade or restart. Ron still fades it out; the next deal restores the
    original gameplay track and permits a fresh first-Riichi transition.
    A draw keeps Riichi music through the hand reveal, fades it for results, and
    also restores original gameplay music at the next deal.

Unit tests additionally drive real Babylon animation frames to check landing and
meld completion timing, added-kan placement, draw duration and stop, silent
hydration, deduplication, stale downloads, failed audio, hidden tabs and disposal.
Discard tests cover both local and opponent seats, additional kan indicators,
red dora enabled/disabled and pooled tile reuse.
Listen to the bundled tracks and effects when reviewing a composition change;
automated buffer and timing checks do not establish subjective musical quality.

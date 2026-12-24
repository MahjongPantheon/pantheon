# Watch mode and tournament fixes

Requested on 1 December 2026. Each numbered fix has its own commit.

1. Done: automatically advance watcher round-result pages after seven seconds,
   following their reveal/payment animation. Final standings remain open because
   there is no subsequent round to continue to. Manual Continue remains available.
2. Done: the ending table is already cleared behind results; closing results now
   publishes empty hands/discards instead of reconstructing the previous round
   before the buffered next deal. The broadcast's underlying delta state is retained.
3. Done: raise the read-only camera hand by 0.9 camera units so it sits above the
   border; retain the smaller read-only scale and normal live-player position.
4. Done: the shared Button has a 24×24 small variant with four-unit icon padding;
   watch/replay viewpoint eyes now render at 16 units rather than being clipped
   by the default button's padding.
5. Done: viewpoint visibility follows the presented HUD state. Queued result data
   no longer hides eyes while earlier tile animations are still running; the
   displayed Ron/Tsumo declaration hides them until the next table presentation.
6. Done: spectator projection now retains the authoritative scored draw waits
   instead of deliberately replacing them with empty arrays. Live results,
   reconnect snapshots and Pantheon replay recordings already retain those waits;
   the shared draw panels render them after hand opening.
7. Done: the lobby polls the public table summary every five seconds and shows
   the number still playing. Finished tables with a delayed broadcast tail remain
   watchable but are excluded from this count; private AI practice is excluded.
8. Done: service chat has a separate centered title and centered body lines.
   Completion uses “Table #N has finished game” above the four named scores;
   other notices use “Service message”. Regular player chat stays inline.
9. Done: the top settings, rounds and exit controls use 48×48 buttons, 20-unit
   icons and equal eight-unit gaps. Replay icons have enough padding space to
   render at their requested size; viewpoint eyes retain the small variant.
10. Done: final-results Copy link writes an absolute URL to the clipboard, with
    the plain-HTTP/permission fallback shared with watch links. The screen reports
    copy success or failure instead of only selecting its canvas text field.
11. Done: each watch-list entry has Watch, Copy link and Open in new tab actions.
    Opening another tab preserves the current list and uses no opener reference.
12. Done: foreground recovery resets the presentation epoch from the latest
    received data, rejoins at the server's newest released snapshot, then resumes
    that stream. Old queued entries are ignored during recovery. A completed
    broadcast's locally received results remain recoverable after joins close.
13. Done: exhaustive and abortive draws show central Draw artwork after the
    hand-opening animations, during the existing three-second reveal interval.
    This also covers draws with no tenpai hands. Results/recovery clear it.
14. Done: Forseti shows unfinished-session counts and compact player/round/honba
    rows, refreshing every five seconds. Njord's existing two-second tournament
    poll reports only round/honba metadata through the Mimir contract. Mimir
    accepts progress from the current dispatcher, rejects other seatings, ignores
    older progress and preserves finished sessions. Normal tournament views retain
    their existing behavior. No database migration or port change is needed.
15. Done: the apparent status hang was a rejected result import when a player
    finished on zero points. The protobuf map default is now normalized without
    accepting missing players. The retained result imported automatically and the
    test tournament became finished. See [the investigation](tournament-zero-score-import.md).

Validation uses the owning container suites and focused browser checks. The
starting checkout was clean at `05b24eb8`; earlier surface work is already committed.

Final owning suites: Skadi 510, Njord 425, Mimir 1,079 (12 skipped), Forseti 371.
Focused Chromium checks cover both toolbar display scales, real clipboard copying,
new watch tabs, automatic results continuation, foreground stream recovery, both
Draw announcements and the real online-tournament admin flow. Translation generation
preserves every existing translation; the two new progress labels include Russian.

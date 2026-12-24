# SKADI-047: Close lower-priority call choices immediately

Use valid four-player hands with competing Chi/Pon/Kan and Ron offers on 4 man.
Open all three Chi variants, then exercise these cases without answering Chi:

1. Another player declares Ron while Pon is still unanswered. The round resolves
   immediately, the choices close, and the Ron cut-in renders without meld buttons.
2. Another player requests Pon while a third player can Ron. Chi closes at once;
   the meld remains uncommitted until Ron is answered. Declaring Ron overrides Pon.
3. Another player declares Ron while open Kan is still unanswered. Ron resolves
   immediately without waiting for Kan or adding a meld to the table.
4. Another player requests open Kan with no Ron offer. Chi closes and the Kan and
   replacement draw proceed without waiting for the Chi response.

Run `./Skadi/tests/multiplayer.sh --grep SKADI-047` from the repository root.
The tests exercise the real engine, Redis, sockets, store, canvas choices and Ron
artwork. Rendered Ron frames must contain no competing meld buttons or tile choices.

Focused Njord tests also cover a Chi response already submitted before Ron,
multiple winners, Ron overriding an already requested Pon or Kan, unchanged clocks
for remaining Ron offers, reconnect recovery, and ignored stale responses.

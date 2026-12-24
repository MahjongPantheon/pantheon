# SKADI-084: Next-round controls wait for results to close

1. Reveal a completed hand and check that automatic-play controls stay hidden.
   Display round results, then hold the presentation queue while receiving the
   next deal and a Furiten status.
2. Results stay visible. Automatic-play controls, the Furiten indicator and
   player avatars remain hidden despite the newer received state.
3. Resume presentation. Results close before those gameplay controls return.

Implemented in `tests/skadi-scene.spec.ts`. The development fixture pauses only
the presentation queue, keeping real canvas rendering and live store updates
active so early interface visibility is observable.

# Babylon application interface migration

## Plan

1. Replace React contexts and root rendering with an explicit application lifecycle,
   retaining Redux, Twirp, Socket.IO and the existing gameplay scene.
2. Build reusable Babylon GUI buttons, inputs, scroll areas, image effects,
   landscape placement and keyboard/screen-reader equivalents.
3. Keep one café background and one portrait layer mounted across menu screens.
   Reproduce character browsing, framing, animation, biographies and selection.
4. Add a home menu, registered-event list and lobby/chat pages. Keep the account,
   ticket and Characters controls in a persistent bottom row on these pages.
5. Port login, coin refills, ticket purchases, draws and recovery. Center transparent
   ticket content over a slightly blurred café background.
6. Replace the React gameplay host and development fixtures, then remove React
   dependencies and its Vite plugin. Preserve game scene initialization and cleanup.
7. Validate state transitions and races with unit tests, real browser flows and
   desktop and smaller-landscape screenshots; run container lint, type checks and production build.

## Assumptions and questions for morning review

- The initial authenticated page is the two-choice home menu. Common lobby opens
  its chat directly; Event lobbies first opens the registered-event list.
- Event eligibility continues to mean active, registered Pantheon events returned
  by Mimir. Event lobbies have Join match/Cancel but no AI practice button.
- Back from chat returns to the menu (or the event list for an event lobby).
  Leaving a lobby cancels an outstanding matchmaking request.
- The account row stays visible on home, event-list and chat pages. Character
  selection keeps its existing complete layout, so this row is hidden there and
  on ticket pages. Back restores the previous page.
- Landscape orientation is required, including during gameplay. Portrait view shows
  only a rotate prompt. A user-activated button attempts fullscreen and landscape
  locking where supported; manual rotation remains available when locking fails.
  There are no alternate narrow-screen layouts or horizontal account-row scrolling.
  Smaller landscape displays scale the same layout uniformly. Fullscreen locking follows
  the [Screen Orientation API](https://www.w3.org/TR/screen-orientation/); rejection
  returns to the manual-rotation prompt.
- Login is also drawn with Babylon GUI. Invisible native semantic equivalents
  remain for screen readers, password managers, text entry and keyboard access;
  they do not draw interface elements and do not depend on React.
- Existing ticket odds, prices, wording, server-authoritative results and receipt
  recovery remain. Coin refill remains available through the coin control at zero.
- The selected portrait on home/chat uses the character-selection framing and
  shadow. Browsing a different portrait does not change the gameplay selection.
- Should there eventually be a logout/settings control? None is added in this
  migration because it was not part of the requested layout.

- The React-based Babylon editor and Inspector packages were removed alongside
  React; the old Shift+I Inspector shortcut is removed. Development scene fixtures
  retain their plain HTML diagnostic toolbar, outside the product interface.

## Validation

- `./run test Skadi`: 239 tests passed, including 12 new controller, orientation and
  portrait-motion checks. Coverage includes stale refreshes, receipt recovery,
  HTTP-origin request IDs, refreshes started during a purchase, and cancellation
  before matchmaking acknowledgement.
- `./run lint`: all configured service checks passed. The final affected-service
  `./run lint Skadi Fenrir` also passed, including Fenrir's browser-test types.
- `./run task Skadi build`: passed with React absent from the dependency graph.
  Vite retains its existing advisory about large Babylon chunks.
- Real-service browser checks passed for the full AI round/next deal/reload,
  30-second AI abandonment, ticket purchases/draw recovery, coins/refills,
  all 18 portraits and server biographies, canvas navigation and four-player
  registered-event matchmaking. Portrait rotation during gameplay also verifies
  the menu canvas's rendered resolution before resuming the same match.
- Desktop home/chat/characters/tickets and small-landscape/rotation screenshots
  were inspected. Character selection keeps the existing composition.
- All 54 deterministic gameplay cases passed across the broad run and isolated
  reruns. The suite caught and fixed a hidden loading layer intercepting Tab.
  The documented single-worker run passed the two result cases affected by
  concurrent software rendering (a wall-clock timeout and a resize measurement).
- The 34 existing gameplay snapshots were refreshed for the previously updated
  avatar/portrait artwork and the font metrics after removing the global HTML
  stylesheet. Table, result, declaration, rank and compact-layout images were
  inspected; geometry and behavior assertions remain in place.
- `bash Skadi/tests/multiplayer.sh --grep SKADI-031`: passed registered-event
  access, outsider rejection and complete event-history recording. Its temporary
  Redis fixture was stopped by the script's cleanup handler.
- Account and ticket persistence checks use public semantic controls, so they
  remain usable with production builds. Tests needing GUI inspection explicitly
  skip production builds, where the development bridge is absent.

The final focused browser rerun passed all seven cases, including the landscape-only
result fixtures and production-compatible account/transaction assertions.

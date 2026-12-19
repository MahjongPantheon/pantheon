# Fenrir test-case descriptions

[UI-006](ui-006-addon-rollout.md) checks default-off controls and late runtime configuration using only public services.

[UI-007](ui-007-tyr-yaku-safe-areas.md) checks Tyr yaku-list scrolling, horizontal
overflow, and visible navigation for tsumo and single/double/triple ron with
emulated iPhone PWA safe areas in portrait and landscape.

Describe one user outcome per case using [template.md](template.md). Keep a complete journey, such as sign-up, email confirmation, and login, together when those stages prove one outcome.

Use a stable ID and one Markdown file per case, named `<lowercase-id>-<scenario>.md`. Start every Playwright test title with `<ID>: ` so descriptions and reports can be matched. Before implementing a supplied case, search the specs for its ID and check this index for equivalent coverage. Update an existing matching test instead of recreating it. Preserve established IDs and assign an unused ID only to a new case.

| Case                                                   | Purpose                                                                                 | Existing implementation                                                                                                                           |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| [AUTH-001](auth-001-signup-confirm-login.md)           | Sign up, confirm email, and log in                                                      | `AUTH-001: Visitor can sign up, confirm their email, and log in` in `tests/register.spec.ts`                                                      |
| [AUTH-002](auth-002-signup-from-tyr.md)                | Open sign-up from Tyr                                                                   | `AUTH-002: Visitor can open account sign-up from Tyr` in `tests/register.spec.ts`                                                                 |
| [SMOKE-001](smoke-001-open-sigrun.md)                  | Open the public ratings frontend                                                        | `SMOKE-001: Visitor can open Sigrun` in `tests/open.spec.ts`                                                                                      |
| [AUTH-003](auth-003-recovery-from-tyr.md)              | Open password recovery from Tyr                                                         | `AUTH-003: Visitor can open password recovery from Tyr` in `tests/register.spec.ts`                                                               |
| [SMOKE-002](smoke-002-open-tyr.md)                     | Open the mobile game assistant                                                          | `SMOKE-002: Visitor can open Tyr` in `tests/open.spec.ts`                                                                                         |
| [SMOKE-003](smoke-003-open-forseti.md)                 | Open the administration frontend                                                        | `SMOKE-003: Visitor can open Forseti` in `tests/open.spec.ts`                                                                                     |
| [SMOKE-004](smoke-004-create-event-with-users.md)      | Create a local event and register eight players                                         | `SMOKE-004: Create a local event and add players there` in `tests/events.spec.ts`                                                                 |
| [SMOKE-005](smoke-005-local-session-round-outcomes.md) | Finish a local session with varied outcomes and compare Tyr/Sigrun results              | `SMOKE-005: Registered player can finish a local session and view matching results in Tyr and Sigrun` in `tests/local-session.spec.ts`            |
| [SMOKE-006](smoke-006-basic-tournament-seatings.md)    | Complete a two-table tournament with random, Swiss, and interval seating                | `SMOKE-006: Administrator and players can complete a two-table tournament with random, Swiss, and interval seating` in `tests/tournament.spec.ts` |
| [SETTINGS-001](settings-001-tobi-persistence.md)       | Save and reload enabled and disabled tobi settings                                      | `SETTINGS-001: Administrator can save and reload the tobi setting` in `tests/tobi-settings.spec.ts`                                               |
| [SETTINGS-003](settings-003-abortive-draw-options.md)  | Save abortive-draw modes and record triple ron with other abortives enabled             | `SETTINGS-003: Administrator can allow triple ron while keeping other abortive draws` in `tests/abortive-draw-settings.spec.ts`                   |
| [UI-001](ui-001-forseti-responsive-navigation.md)      | Preserve Forseti navigation at viewport boundaries                                      | `UI-001: Visitor can navigate Forseti at mobile, tablet and desktop widths` in `tests/forseti-layout.spec.ts`                                     |
| [UI-002](ui-002-forseti-theme-persistence.md)          | Preserve Forseti theme and dimmed palette preferences                                   | `UI-002: Visitor can persist Forseti color scheme and dimmed palette` in `tests/forseti-layout.spec.ts`                                           |
| [UI-003](ui-003-forseti-drawer-swipe.md)               | Dismiss the narrow-screen drawer with a deliberate left swipe                           | `UI-003: Visitor can dismiss the narrow-screen drawer with a left swipe` in `tests/forseti-layout.spec.ts`                                        |
| [UI-004](ui-004-sigrun-display-preferences.md)         | Retain Sigrun display preferences and navigate desktop, tablet, and mobile menus        | `UI-004: Visitor can navigate Sigrun and retain display preferences on desktop/tablet/mobile` in `tests/sigrun-ui.spec.ts`                        |
| [UI-005](ui-005-sigrun-drawer-swipe.md)                | Dismiss Sigrun navigation with a deliberate left swipe and matching close-button target | `UI-005: Visitor can dismiss Sigrun navigation with a left swipe at 375px/900px` in `tests/sigrun-ui.spec.ts`                                     |
| [AUTH-004](auth-004-password-recovery.md)              | Complete recovery, log in, and reject reuse of a consumed link                          | `AUTH-004: Account owner can reset a password once and log in with the new password` in `tests/recovery.spec.ts`                                  |
| [AUTH-005](auth-005-avatar-authorization.md)           | Upload an avatar through Frey and deny direct anonymous replacement                     | `AUTH-005: Account owner can upload an avatar through Frey while direct replacement is denied` in `tests/avatars.spec.ts`                         |

[SMOKE-007](smoke-007-three-player-session.md) covers creating and completing a
three-player session through Forseti and Tyr in `tests/sanma.spec.ts`.

SMOKE-005 and SMOKE-006 share the [complete yaku hand catalogue](smoke-hand-catalogue.md) and explicit per-game score fixtures. Each event covers all 46 yaku, compatible combinations, and varied fu/dora; their per-attempt budgets are 30 and 60 minutes respectively.

These descriptions cover all existing tests; improvements and coverage limits are identified separately. AUTH-003 covers navigation to password recovery; AUTH-004 covers the password-reset journey.

[RULES-001](rules-001-correct-session-seating.md) covers atomic starting-wind
correction after recorded rounds in `tests/correct-seating.spec.ts`.

[PWA-001](pwa-001-sigrun-reload.md) verifies online SSR reloads and offline cached-shell
rendering with a real Sigrun service worker in `tests/sigrun-pwa.spec.ts`. It requires
a production SSR build and explicitly skips on the development Vite server.

For implementation, follow the Fenrir guidance in [AGENTS.md](../../AGENTS.md). Assert every documented expected result and keep the description aligned with the implementation. Use setup helpers for unrelated prerequisites so cases remain independent.

[REFEREE-001](referee-001-shared-notes.md) verifies shared private referee notes,
player links on Penalties, and denial for ordinary players and anonymous callers
in `tests/referee-notes.spec.ts`.

Run flows from the repository root with `./run e2e dev` against the development stack. See the [root README](../../README.md) for environment setup and the production-build e2e flow. Development e2e runs do not cover SSR.

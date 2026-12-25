# Optional online-game add-on

The public Pantheon services include the account, event, statistics and API support
for an optional online-game server and client. The game implementation, assets,
standalone containers and game-specific browser tests belong to the separate add-on
checkout. A normal public installation does not require either game service.

## Frontend rollout

The production environment template contains:

```dotenv
VITE_ENABLE_PANTHEON_ADDON=false
```

Keep this value in `Env/.env.production` until the public controls should appear.
Only the exact string `true` enables the new interface. Missing, empty and false values keep it off;
the code defaults to off independently of the environment template.

When disabled, Forseti retains its existing event choices, online-event form,
navigation and profile layout. Pantheon nicknames, new event types, game settings,
bot controls and links to the new standalone pages are hidden.
Sigrun retains its existing event icons, navigation and rules views. Hidden profile
fields are omitted from updates rather than cleared.

Direct routes needed by the separately deployed game remain available with either
flag value: embedded login and nickname editing, code-account completion and its
confirmation link, and the superadmin message composer. They add no navigation
links to the legacy interfaces. Existing authentication, referrer/nonce checks and
backend permissions still apply. This lets Skadi sign users in before the public
interfaces advertise the add-on.

When enabled, the supported online-game controls become available. Backend
permissions and authentication still apply; this is a presentation flag, not an
authorization mechanism. The new backend API contracts remain available with either
flag value so the optional services can be deployed separately.

Mimir also uses this flag to enable tournament-change notifications to Njord,
including recovery after startup. With it off in Mimir, common-lobby and practice
play remain available, but committed tournament edits do not trigger discovery
refreshes in a running Njord. Testing live tournament management requires enabling
the flag in Mimir's own environment. The frontend services can keep their flag off
while these backend notifications are enabled.

## Configuration delivery

Image builds discover the flag in each frontend's application hooks and read it
from `runtime-env.js`. Container startup exports public `VITE_*` settings only.
Sigrun's server rendering receives the same settings before importing its rendering
bundle. Recreate/restart the production workers after changing their environment.
Source builds use Vite's normal environment handling and require rebuilding the
frontend when build-time values change.

A base production deployment (`./run prod start`) can omit `NJORD_URL_INTERNAL`,
`NJORD_URL`, `VITE_NJORD_URL`, `SKADI_URL` and `REPLAY_STORAGE_DIR`. Keep the flag
off in Mimir and the frontend services. Base startup excludes Njord and Skadi;
Mimir skips their tournament notifications. The database's replay backup mount
uses `./data/replays` when no storage directory is configured. Full-stack commands
such as `prod_full` still explicitly include both game services.

Runtime configuration announces `pantheon:environment` after installing its values.
Mounted views subscribe through `useSyncExternalStore`: they stay in the legacy
state until configuration is available, then update without polling or reloading.
The runtime replacement also tolerates a missing configuration object. Changing
configuration does not grant any additional backend permission.

## Validation

Run `./run lint`, `./run test` and `./run infra-test` through the development stack.
Focused frontend tests cover missing/false flags, late updates, profile-field
preservation, unchanged legacy forms, explicit opt-in and server rendering. Runtime
tests cover passing the flag to both Forseti and Sigrun while excluding secrets.
The public branch must contain no game implementation or game-only test paths.

The compiled Mimir API and cron smoke check removes the optional game settings
and explicitly disables the add-on. The legacy event browser smoke check also
pins the flag off, removes public game URLs and fails if a game service is
contacted while creating an event, registering players or finishing the event.

The 15 December 2026 split was checked against `public/master` (`bd3b39db`).
Twelve baseline/candidate views had zero differing pixels: Forseti login at
390/900/1440 px, profile/new-event/external-online forms at 390/1440 px, and the
Sigrun event-list layout at 390/900/1440 px. These checks cover legacy views with
the flag off; unit tests additionally cover existing add-on event records falling
back to the legacy online icons/navigation/tabs. Explicit opt-in and late updates
have separate frontend and browser checks.

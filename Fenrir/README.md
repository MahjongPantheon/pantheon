## Fenrir: Pantheon e2e testing tool

Goals:

- e2e testing
- performance testing
- try to set things on fire as much as possible

CI retries a failed test once to collect its diagnostic trace. A test that passes
only on retry still fails the run (`failOnFlakyTests`), so further retries cannot
make CI green. The workflow and results table report flaky tests as failures.

Fenrir uses Playwright as testing framework.

The default run uses four workers for independent browser contexts, generated
accounts and uniquely named events. A separate `chromium-isolated` project runs
with one worker after that phase. The explicit parallel allowlist in
`playwright.config.ts` covers independent DOM/API journeys and socket decoding.
All Skadi canvas journeys, including menus and mixed-service nickname checks,
stay isolated along with real frame measurements, multiplayer pages and
disposable fixture suites. New specs start in the isolated phase until their
resource use is checked. Concurrent menus also contended for Wasm startup,
artwork preparation and the software GPU on CI; the earlier small warm-menu
benchmark did not establish that the wider menu suite could run concurrently.

Run the complete suite with `./run task Fenrir run`. A focused ordinary spec can
use `--project=chromium --no-deps`; a focused isolated spec uses
`--project=chromium-isolated --no-deps`. Playwright schedules the isolated phase
as a teardown so failures in ordinary tests cannot suppress it. Without
`--no-deps`, teardown projects run in full even when a file or grep filter is
supplied.
The disposable fixture scripts select the latter automatically. An explicit
`--workers=1` remains available for diagnosis and Playwright UI stays serial.
Both projects use the existing `chromium` screenshot baseline names because
their browser configuration is identical; moving a suite between scheduling
groups must not create another set of baselines.

Related assertions share one rendered fixture when their setup is identical:
watch-list progress and friendly-game labels run together for each language and
viewport; achievement number/case and English seat wording share their page.
The login journey checks the five entry choices, Continue, Back, retained drafts,
visible passphrases, and the separate Forseti registration page. It covers desktop
and mobile form widths as well as native keyboard selection.
Distinct live, replay, mobile, reduced-motion and failure-path journeys remain
separate even when they exercise the same control.
Chrome mobile Mail checks cover fullscreen landscape selection before and after
login, message loading and reopening, and rotation while reading. They use actual
touch input and CDP device rotation; see [SKADI-113](testcases/skadi-113-mobile-mail.md).

Timer-driven browser checks install `page.clock` before navigation. Wasm receives
`performance.now()` and `Date.now()` from JavaScript, so its deadlines and frames
follow that clock as well. After assets are ready, `utils/skadi-clock.ts` pauses
time and can fast-forward a deadline plus one rendered Wasm frame without
replaying thousands of unnecessary frames. Keep `runFor` for intermediate
animation or particle evolution, real time for performance sampling, and
server-side fake clocks for service-owned deadlines.
Skadi's development server sends its own WebSocket heartbeat. Browser fake time
also pauses Vite's client ping; without server traffic, Nginx's real 60-second
idle timeout can disconnect HMR and reload a running test. Keep this heartbeat
on the server's real clock, independently of browser animation time.

Browser-cookie fixtures use `COOKIE_DOMAIN` from the selected environment for
the `.pantheon.local` development hosts and `.pantheon.internal` CI hosts.

Failure screenshots use Playwright's per-test output directory and are attached
to the report. Test titles stay in report metadata rather than filenames, so
punctuation such as colons cannot prevent GitHub from uploading the artifact.

By default, private game specs use `utils/addon-test.ts` to explicitly enable the optional
frontend controls in every player context and authentication frame. Public specs
retain the default-off environment. Account, nickname, message, practice-game and PWA journeys
explicitly keep the flag off, including authentication frames and account-upgrade
popups, to cover testing before announcement. The browser fixture does not change
server settings. The source CI overlay enables `VITE_ENABLE_PANTHEON_ADDON` only
in Mimir so committed tournament seatings reach Njord; frontend rollout flags
remain off. Public navigation still follows each frontend's own setting.

Skadi's deterministic canvas cases run against its Vite development server:

```sh
./run task Fenrir run skadi-scene.spec.ts --no-deps --workers=1 --retries=0
```

They use actual canvas rendering, tile picking, scene assertions, and screenshot
baselines without accounts or a Njord socket. They skip production builds because
the harness is development-only. See [Skadi's canvas testing guide](../Skadi/README.md#fenrir-conformance-checks)
for manual scenarios and baseline review, and [SKADI-002](testcases/skadi-002-initial-scene.md),
[SKADI-003](testcases/skadi-003-canvas-discard.md), and
[SKADI-004](testcases/skadi-004-round-reset.md) for expected results.

The **Build container for e2e testing** GitHub Actions workflow builds and publishes
AMD64 and ARM64 images in parallel, tagged with `latest` and the commit SHA. It runs
on changes under `Fenrir/` on `master`, or manually through **Run workflow**.

#### Debugging with Playwright UI

With the development stack and Fenrir container running, execute from the repository root:

```sh
./run e2e ui
```

Open [http://localhost:4011](http://localhost:4011) in your host browser and keep the command running. Use the localhost URL so browser features such as service workers have a secure context. No custom hostname, hosts-file entry, HTTPS setup, or external reverse proxy is needed.

Select a test (for example, filter by `SMOKE-004`), press its run button, and inspect the action timeline, DOM snapshots, source, network requests, and errors. Enable the eye icon to rerun tests when their source changes. Tests and their browsers execute inside Fenrir, so the host browser does not need to resolve the service domains. UI runs use one worker and no retries. They create test data just like normal E2E runs.

Press Ctrl+C in the terminal to stop the UI server. You can also use `./run task Fenrir ui` from the host, or `bash tasks.sh ui` from `/var/www/html/Fenrir` inside the container. The UI uses port 4017 inside Fenrir and the Nginx/WebSocket proxy to container port 80, published at host `127.0.0.1:4011`. The target copies the mounted proxy configuration into Ubuntu Nginx's `conf.d` directory, validates it, and reloads Nginx before starting Playwright. This also fixes existing containers whose image copied the configuration into the unused `http.d` directory. The Compose mapping publishes container port 80 at host port 4011; recreate an existing Fenrir container if it still publishes the previous host port. Run only one UI server at a time; no desktop display or X server is required.

If Fenrir is not running, start only its container against the already-running development stack:

```sh
ENV_FILENAME=.env.development ./run compose --profile e2e up -d --no-deps fenrir.pantheon.internal
```

Architecture is detected automatically. For missing dependencies or browser executables, run `./run task Fenrir deps`. Starting UI mode does not rebuild services or automatically run the test suite.

See [Playwright's UI Mode documentation](https://playwright.dev/docs/test-ui-mode) for the debugging controls.

#### Account-backed test setup

SMOKE-004, SMOKE-005, and SMOKE-006 each create nine fresh ordinary accounts through Frey before browser actions. On the development stack, configure `FREY_URL` with its `.pantheon.local` URL. The helper uses `RequestRegistration` and `ApproveRegistration` with Frey's development confirmation codes, without requiring superadmin credentials or sending email.

Alternatively, provide both `E2E_SUPERADMIN_EMAIL` and `E2E_SUPERADMIN_PASSWORD` for an existing Frey superadmin through the Fenrir process environment or an ignored `Fenrir/.env.e2e.local` file. This selects the guarded `E2eCreateAccounts` RPC and requires Frey to run with `E2E_TEST_MODE=1`. Playwright reads the local file when run from the Fenrir directory, including inside the container; exported environment variables take precedence. Do not put credentials in tracked environment files. Incomplete or invalid credentials fail explicitly; setup does not bootstrap or grant superadmin rights. Without credentials, setup requires a `.pantheon.local` Frey URL and actual development confirmation codes.

The CI production-build flow uses `.pantheon.internal` hosts from `Env/.env.e2e`. Its workflow bootstraps the default administrator in the fresh CI database, writes its fixture credentials to the ignored local file, and selects the guarded API path. Browser actions still use newly created ordinary accounts. Production server builds receive the e2e configuration as their runtime `.env.production` file. Development runs use `Env/.env.development` and the already-running `.pantheon.local` services instead.

CI first runs `skadi-startup.spec.ts` against the compiled production client with
`SKADI_EXPECT_MODE=production`. This checks the actual login form and verifies
that inspection hooks are absent. Startup commands select the file with
`--no-deps --workers=1`, without a project filter, so moving the spec between
scheduling groups cannot exclude it. Build, production startup and development
startup have separate rows in the CI results table.
`./run e2e skadi` then recreates Skadi with
Vite and compiled Mimir with tournament notifications enabled through
`compose.e2e.yaml`. Other services keep their compiled builds and frontend
rollout defaults remain off.
The same startup case runs with `SKADI_EXPECT_MODE=development` before the full
suite. Canvas controls, preview routes and source-module fixtures require this
server. Run these steps after `./run e2e prepare` when reproducing CI locally;
`./run e2e dev` already uses the development client.

Follow the root README's development `./run e2e dev` flow. To run only this case inside the running Fenrir container, enter it with `./run shell Fenrir`, then run from `/var/www/html/Fenrir`:

```sh
CI=true ./node_modules/.bin/playwright test tests/events.spec.ts --no-deps --grep SMOKE-004
```

SMOKE-005 follows the same account setup, records a complete local session in Tyr, and compares the finished results with Sigrun. Run it with `CI=true ./node_modules/.bin/playwright test tests/local-session.spec.ts --no-deps --grep SMOKE-005`; see [its case description](testcases/smoke-005-local-session-round-outcomes.md) for the round sequence and score checkpoints.

SMOKE-006 records six tournament games across random, Swiss, and interval seatings, including all 46 yaku, timer start, round cancellation, and administrator approval. Each game receives a randomly assigned small hand subset without replacement; the six subsets together cover all yaku. The report records the hand plan. Tyr's complete log is checked once immediately before each game's final hand, and Sigrun logs use a single collection comparison. Its per-attempt timeout is 60 minutes, with 30-second action and tournament-transition waits. Run it with `CI=true ./node_modules/.bin/playwright test tests/tournament.spec.ts --no-deps --grep SMOKE-006`; see [its case description](testcases/smoke-006-basic-tournament-seatings.md).

The tests use a fresh ordinary account as the event administrator. Accounts and the uniquely named TEST event are retained in the test environment. See [the case description](testcases/smoke-004-create-event-with-users.md) for assertions and coverage limits.

SMOKE-005 has a 30-minute per-attempt timeout. Both scenarios use the [compatible hand catalogue](testcases/smoke-hand-catalogue.md) and explicit score fixtures, with varied fu/dora and complete yaku coverage per event. These budgets also apply in Playwright UI; individual missing controls still fail within their bounded action/assertion waits.

#### Legend

Fenrir plays a key role during the events of Ragnarök, where he is foretold to assist in setting the world aflame, resulting in the collapse of humanity and society.

The `skadi-*.spec.ts` cases target the canonical Rust client through `SKADI_URL`.
The development environment uses `skadi.pantheon.local`. Run the full selection
with `./run task Fenrir run skadi --no-deps --workers=1 --retries=0` when
diagnosing only the game client. Both Chromium projects are included, and the
one-worker override keeps rendering captures isolated. For the parallel CI
selection use the unfiltered default run. Selecting
`--project=chromium --no-deps` omits the isolated suites.
The multiplayer, character challenge, gift, shop and PWA cases require their
disposable fixture runners in addition to that selection:

```sh
bash Skadi/tests/multiplayer.sh
bash Skadi/tests/character-challenges.sh
bash Skadi/tests/messages.sh
bash Skadi/tests/shop.sh
bash Skadi/tests/pwa.sh
```

Run these from the host with the development containers available. They target
the Rust client, run application/browser commands through `./run` and clean up
their own fixture data or temporary listeners. Extra Playwright arguments are
forwarded, including `--grep` and `--shard`. The PWA runner builds a static
development-mode bundle with the real production service worker and canvas
inspection enabled; its preview uses an OS-assigned internal port. No service
port or proxy changes are needed.

Review screenshot baseline updates independently from implementation changes.
The retired renderer is available in Git history. Fixed [meld geometry captures](tests/fixtures/README.md)
and the existing screenshots preserve regression coverage without a second client.
The native client also has [browser smoke checks](../Skadi/README.md#browser-checks).

Capture native Skadi startup and ten seconds of playback CPU through the same
development container:

```sh
./run task Fenrir profile-skadi-native comparison
```

The optional label names JSON summaries and compressed CDP traces in ignored
`profiles.local/threads`. `SKADI_URL` can override the canonical development URL.
Use an idle stack and run captures sequentially without builds, lint or browser
checks. The capture separates main-thread CPU from wall time and counts actual
native frames; see [Skadi's worker measurements](../Skadi/WORKERS.md) for the
method and limits.

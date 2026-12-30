## Mahjong Pantheon: automated statistics & assistance for japanese riichi mahjong sessions.

![](https://img.shields.io/github/actions/workflow/status/MahjongPantheon/pantheon/build.yml?branch=master&style=for-the-badge)
![](https://img.shields.io/github/license/MahjongPantheon/pantheon?style=for-the-badge)

You may use github issues for error reports and feature requests. Pull requests are especially welcome :)

- Support chat (EN): https://discord.gg/U5qBkexfEQ
- Support chat (RU): https://t.me/pantheon_support

Pantheon can be run in production or in development mode. Please don't use development build for your production setup.

### Container workflows

Docker Compose owns startup, process supervision and logs. `./run` is
our Bash entry point for lifecycle, checks and helpers. Host requirements are
Bash 4+ and Docker with Compose and BuildKit. Node.js, pnpm, gettext and test tools
run inside containers, including the infrastructure regression tests.

Container stdout/stderr logs rotate at 10 MB and retain three files per container
in every mode. This keeps verbose development output from filling the disk used
by PostgreSQL. Existing containers adopt these limits when recreated; restarting
an existing container does not update its logging configuration.

`./run help` lists commands; `./run task SERVICE help` lists owning
service tasks. Makefiles and Just are no longer used.

`./run benchmark [ARGS...]` runs Njord load-test bots in a separate disposable
container, so bot decisions do not count toward the server container's CPU/memory.
It reuses installed Njord source dependencies read-only and requires the target
stack to be running. See [Njord's benchmark guide](Njord/README.md#bot-load-benchmark)
for account setup, concurrency, pacing and reports.

Enable shell completion for `./run` with:

```sh
./run completion install bash
# Or:
./run completion install zsh
```

The installer stores a completion script under
`${XDG_DATA_HOME:-$HOME/.local/share}/pantheon/completions` and adds one source
line to `~/.bashrc` or `${ZDOTDIR:-$HOME}/.zshrc`. Repeating installation updates
the script without duplicating that line. Restart your shell or use the source
command printed by the installer. Rerun installation after moving the checkout.
For manual setup, `./run completion bash` or `./run completion zsh` prints the
script. Completion suggests commands, operations, services and owning service
tasks without contacting containers. An optional final `RC_FILE` argument to
`completion install SHELL` selects another startup file;
`PANTHEON_COMPLETION_DIR` overrides the installation directory.

There are three explicit modes:

| Mode | Application files | Processes |
| --- | --- | --- |
| `dev` | Mounted working tree | Vite and TypeScript watchers |
| `image` | Compiled release images | Production workers |
| `source` | Mounted source and output directories | Compile in containers, then run production workers |

`compose.yaml` owns shared topology, host HTTP ports and persistent data.
Select exactly one of `compose.dev.yaml`, `compose.image.yaml` or
`compose.source.yaml`. `compose.local.yaml` adds the local hostname proxy;
`compose.build.yaml` adds production image builds. Never combine execution-mode
overlays. `docker-compose-{amd64,arm64}.yml` and
`docker-compose-production.yml` are compatibility entry points using Compose
`include`; the runner uses `-f` layers directly. Direct users of the old ARM64
entry point inherit `CONTAINER_ARCH=arm64` from its include environment.

Both architectures share the same configuration. The runner detects architecture
and Docker/Podman once; override `CONTAINER_ARCH`, `CONTAINER_COMMAND` or
`PANTHEON_COMPOSE_PROVIDER` when needed. Docker Compose is the validated baseline.
Podman requires a Compose provider supporting the selected features; the old
entry points additionally need `include`, and image mode needs volume subdirectory
mounts. Check your provider with the configuration validation described below.

`tools` enables pgAdmin; `monitoring` enables Grafana, cAdvisor, the PostgreSQL
exporter and Dozzle; `e2e` enables Fenrir. For example:

```sh
COMPOSE_PROFILES=tools,monitoring ./run dev
```

All modes retain the `pantheon` project, network, published ports and existing
named data volumes. Switching modes reuses databases and uploads and can apply
migrations. It never deletes named volumes. Use a disposable database setup for
experiments requiring clean data; changing only the project name is insufficient
for parallel stacks because this installation retains its fixed subnet and host
ports. The local proxy owns port 80, so stop any competing host proxy first.

### Production build

For server prerequisites, external reverse proxy, TLS and mail configuration,
see [Production Setup Guide](docs/technical/production-setup.md).
Create the ignored `Env/.env.production` from an Env example and configure your
public URLs. Keep private DKIM keys on the host in `Hermod/opendkim_keys`.

```sh
./run prod start <commit-tag>       # Obtain missing images and start
./run prod_full start <commit-tag>  # Also include Njord and Skadi
```

`prod` manages the eleven base applications and their infrastructure. `prod_full`
supports the same commands and adds Njord and Skadi. Image checks, pulls,
application lifecycle commands, logs and readiness checks follow that scope;
base commands leave any already-running Njord and Skadi containers alone.
Development, local image builds and source production still include the full setup.

Production startup validates configuration, checks image availability, initializes
runtime dependency directories, starts containers, streams application logs while
waiting for readiness, then warms Sigrun and Bragi with six requests each. There
is no fixed startup deadline; dependency or migration failures, stopped containers,
and failed Supervisor programs fail startup. Ctrl+C stops waiting without deleting
data. Static Tyr and Forseti bundles need no runtime dependency installation.
Other services install locked dependencies in the persistent `services_modules`
volume; source migration and cron tools for Frey/Mimir remain available. Missing
packages require registry/Git access. Existing dependency and cache volumes are
preserved. BuildKit caches stay outside the resulting image layers.

Production applications (image and source modes) and shared infrastructure use
`restart: unless-stopped`. Running containers return automatically after a host
reboot when Docker starts; manually stopped containers stay stopped. Enable Docker
at boot as described in the production setup guide. After upgrading this checkout,
run `./run prod start <tag>` to apply restart policies to existing
infrastructure as well as applications; `prod restart` does not apply configuration
changes. For mounted sources, use `./run source-prod start`.

```sh
./run prod pull <tag>                  # Fetch without changing containers
./run prod recreate <tag>              # Adopt selected images/config; wait; warm up
./run prod restart                    # Restart existing containers; wait; warm up
./run prod update <tag>                # Pull, recreate applications, wait, warm up
./run prod warmup
./run prod status
./run prod logs
./run prod stop                       # Stop applications, retain infrastructure
./run prod down                       # Stop/remove stack, retain data volumes
```

`restart` restarts existing containers; `recreate` adopts selected images and
configuration. `recreate` and `update` replace only the selected applications,
using `--no-deps`; Redis keeps its container and server process, and PostgreSQL
and other infrastructure stay running. The source compilation recreation step
uses the same dependency protection. Infrastructure image tags are not required
for application-only recreation. Optional Compose profiles remain available.
`start` applies infrastructure configuration changes too. Specify the same tag
for each operation. `latest` is the default; commit tags are preferable for
repeatable deployments. Commands do not update the Git checkout.

`prod down` removes base services and shared infrastructure while leaving Njord
and Skadi containers untouched; `prod_full down` removes the entire stack.

Changing public `VITE_*` or other environment settings requires recreation.
Image builds defer public frontend settings to `/runtime-env.js` at startup;
all `VITE_*` values are public and must never contain secrets.

For online-game replay links, set `SKADI_URL` to Skadi's public origin. Completed
replay JSON files persist in the host folder `REPLAY_STORAGE_DIR` (default
`./data/replays`), shared writable with Njord and read-only with Skadi. Back up
this folder along with the database and uploads. Files are grouped by their UUID's
first two characters; public replay URLs stay unchanged and existing flat files
migrate on consumer startup. See [Njord replay storage](Njord/README.md#replay-storage).

On a fresh database, `./run bootstrap-admin` creates the default administrator
(`admin@localhost.localdomain`, password `123456`). Change its email and reset its
password immediately through Forseti.

#### Testing production images locally

```sh
./run local-prod registry <tag>        # Pull the selected GHCR release and start
./run local-prod build                 # Build working tree, then start
./run local-prod local                 # Start the complete existing local build
./run build-images            # Build images without changing containers
./run dev                             # Return to development
```

Local builds use `local-production`; override the tag with a positional argument
or `PROD_LOCAL_TAG`. Incomplete local image sets fail before
switching the running stack; **there is no fallback to another tag**. A build
failure also leaves the running stack in place. Local and CI builds use the same
production Dockerfile stages. Development stages omit application compilation.
CI publishes release commit tags and separate `development`/`dev-<commit>` tooling
tags; its base image dependency is pinned to the same commit.

Local production defaults to `Env/.env.e2e`, including local test credentials and
enabled fixture APIs. It is unsuitable for public deployment. Override with
`PROD_LOCAL_ENV=.env.custom`. The local proxy is managed by Compose and replaces
the old standalone proxy automatically. Add these hosts to `/etc/hosts`:

```text
127.0.0.1 bragi.pantheon.internal forseti.pantheon.internal sigrun.pantheon.internal tyr.pantheon.internal
127.0.0.1 frey.pantheon.internal mimir.pantheon.internal hugin.pantheon.internal gullveig.pantheon.internal
127.0.0.1 hermod.pantheon.internal skirnir.pantheon.internal meili.pantheon.internal
```

Open `http://bragi.pantheon.internal`, `http://forseti.pantheon.internal`,
`http://sigrun.pantheon.internal` or `http://tyr.pantheon.internal`.
`.pantheon.local` routes to development watchers; `.pantheon.internal` routes to
production workers. HTTP supports normal application/SSR checks; PWA testing
requires local HTTPS. Rebuild after changing application code in image mode.

#### Production compiled from mounted sources

This preserves the older server compilation workflow as a separate mode:

```sh
./run source-prod start               # Tooling images, source deps/migrations,
                                     # compilation, production workers, warmup
./run source-prod compile             # Recompile an existing source-mode stack
./run source-prod logs
```

Source mode defaults to `Env/.env.production`. It mounts service sources,
`Common`, and `*-dist` directories, refreshes locked source dependencies and local
clients on recompilation, compiles with each service's existing
`tasks.sh build`/`tasks.sh prebuild` commands, then recreates workers after successful compilation.
`compile` rejects image-mode containers. Installations remain locked at startup.
Unlike image builds, compilation writes host build outputs and may refresh their
runtime dependencies. Run `start` again after configuration or Dockerfile changes.
Use `PANTHEON_LOCAL=true ENV_FILENAME=.env.e2e` for a local source-mode setup.
Image deployments never call this workflow.

#### Frontend PWA updates

Tyr, Forseti, and Sigrun check for a new service worker on startup, when returning
to a visible tab, when reconnecting, and every five minutes while visible and
online. After the new worker has installed its precached assets, the PWA client
reloads the page automatically. Unsaved form input can be lost on this reload.
Failed checks leave the current version running and retry on the next check.

This takes effect after a browser has loaded the updated client code. An already
broken installation may still need a manual reload or its site cache cleared once.

#### Updating container Node.js

The application containers inherit Node.js and npm from Alpine's `nodejs-current` and `npm` packages in `Common/ContainerBase`. Both AMD64 and ARM64 use Alpine's prebuilt packages. pnpm is installed through npm with the `pnpm@12` major-version pin. Service settings and dependency build permissions live in each service's `pnpm-workspace.yaml`; production preparation copies that file alongside `package.json`. Node.js updates follow the selected Alpine branch; update the Alpine base tag when moving to a newer branch. Fenrir has a separate image and runtime.

Run `./run build-base` to rebuild the shared base, then `./run dev --detach` to rebuild dependent service images and recreate their containers. Run the **Build project artifacts & containers** workflow manually in GitHub Actions to rebuild the shared base and application images for both AMD64 and ARM64. Existing running containers retain their previous runtime until recreated.

#### Email agent

Pantheon provides container with pre-installed email agent (Hermod). If you want to send emails signed with DKIM, you will need to place your private keys
to `Hermod/opendkim_keys` folder. Also following setting are required:

- Some unique key in `MAIL_ACTION_KEY` variable in your environment config.
- Mailer root host in `ALLOWED_SENDER_DOMAINS` variable in your environment config. Mailer address also will be set to `noreply@[allowed domain]`.

#### HTTPS

You may use `bin/letsencrypt-scripts` and `nginx-reverse-proxy.example.conf` as an example and reference to set up your SSL certificates using Let's Encrypt.
If you're not intending to use https, please disable corresponding directives in your reverse proxy nginx config.

#### Setting up database backups

Pantheon provides built-in database backups using git. By default, it stores database dump as new commits in `/var/lib/postgresql/backup` folder
of the `Database` container (you can get to shell using `./run shell Database`). If you want to set up some remote backups, you should do the following:

- Set the `BACKUP_GIT_REMOTE` variable in your environment config to point to your backup remote repository. There is an example included in the env file.
- From the repository root, call `./run backup pubkey` command to get ssh public key.
- Add this key to trusted keys in your account in Github, Gitlab or wherever your remote repository will reside.
- Apply the database configuration with `./run prod start`

Backups run hourly, at minute 48. Each backup also compresses every replay prefix
folder using `tar czf`, writing `replays/<prefix>.tar.gz` alongside the `frey2`,
`mimir2` and `hugin` database dumps inside `/var/lib/postgresql/backup`. For example,
`replays/ab.tar.gz` contains `./ab/<uuid>.json`. Replay data is mounted read-only
from `REPLAY_STORAGE_DIR` (default `./data/replays`); unfinished `.tmp` files are
excluded. Archives are staged before replacement and are included in the same
Git commit and optional remote push as the database dumps. A dump or archive
failure stops the backup before committing. Rebuild/recreate the Database
container to install the updated backup scripts and replay mount.

You may view history of backups using `./run backup history` from the repository root. To rollback your
database to previous state you may use either included pgadmin4 container (running at 5632 port) or the one-liner command from the repository root:
`./run backup restore 1234567`, where `1234567` should be replaced with target commit hash (which can be found using `./run backup history` command).
Please note that one-liner will rollback both mimir and frey databases!
It does not restore replay archives. To restore replays, retrieve the desired
`replays/*.tar.gz` files from that backup commit and extract each with
`tar xzf <archive> -C <REPLAY_STORAGE_DIR>`.

Please note that backups will consume quite much disk space. To clean up some space you may consider deleting the `/var/lib/postgresql/backup/.git` directory
and changing the `BACKUP_GIT_REMOTE` variable, followed by containers restart.

### Container healthcheck cost

Application healthchecks inspect Supervisor through its configured local XML-RPC
endpoint and check every required TCP listener. They retain startup failure
markers and include cron processes and development watchers. Probes do not spawn
`supervisorctl`/Python or call application RPCs, databases, or Redis.

All three execution modes probe every 30 seconds in steady state, with five-second
startup probes for 60 seconds. Skadi allows 120 seconds in development and source
modes for the Wasm build. Three failures mark a running container unhealthy
(roughly 90 seconds). Initial readiness still becomes healthy
as soon as a probe succeeds. Image deployments need updated images and recreated
containers to use the new probe and cadence.

See [the load-average investigation](docs/technical/load-average.md) for measurements,
cron scheduling changes, validation, and production follow-up.

### Development environment

Pantheon developer environment works on *nix hosts (mac, linux, *bsd). Windows-based systems
are not supported (while it still MAY work, it is not tested at all, also you may want to try
using it under WSL in Windows 10+).

#### Prerequisites

First, please add the following entries to your `/etc/hosts` file so you could access pantheon services locally:

```
127.0.0.1   bragi.pantheon.local
127.0.0.1   forseti.pantheon.local
127.0.0.1   frey.pantheon.local
127.0.0.1   gullveig.pantheon.local
127.0.0.1   hermod.pantheon.local
127.0.0.1   hugin.pantheon.local
127.0.0.1   mimir.pantheon.local
127.0.0.1   meili.pantheon.local
127.0.0.1   sigrun.pantheon.local
127.0.0.1   skirnir.pantheon.local
127.0.0.1   njord.pantheon.local
127.0.0.1   skadi.pantheon.local
127.0.0.1   tyr.pantheon.local
127.0.0.1   pga.pantheon.local
127.0.0.1   grafana.pantheon.local
127.0.0.1   dozzle.pantheon.local
```

Second, make sure your **local port 80** is not used by any other software (like nginx, apache or another web server).

- If the port is not used, everything should work as is. Please note that in this case Pantheon development environment will use port 80, and no other service using that port can be started until `./run stop` is run.
- Otherwise, please refer to `Common/ReverseProxy/external-proxy.example.conf` file for a list of hosts configuration (for nginx). For other web servers, please use equivalent instructions. Modify configuration of your currently running web server to allow requests pass to the services from your local browser.
- If there is some external nginx running inside docker container on your local machine, you can use `Common/ReverseProxy/nginx.conf` file to add pantheon configuration there. You'll also need to add the container to `pantheon_internal_net` docker network.

#### Installing and running

```sh
./run dev                     # Prepare, start, watch and stream logs
./run dev --detach            # Prepare/start detached; wait for readiness
./run logs
./run shell Frey
./run stop                    # Remove containers; preserve named data
```

[Skadi](Skadi/README.md) is the Rust/WebAssembly game client served at
[skadi.pantheon.local](http://skadi.pantheon.local/). Development tooling includes
its Rust compiler and wasm-pack; `./run task Skadi build development` rebuilds it.

One command builds development tooling if needed, installs locked shared/service
dependencies, migrates databases and starts all watchers. Foreground startup
streams container logs from preparation onward; Ctrl+C stops the stack. Detached
startup returns after application healthchecks pass. Both modes print a bordered
readiness message with links to Tyr, Sigrun and Forseti once all 11 applications
are healthy. Foreground logs continue after the message. Watchers run under Supervisor
inside containers, with grouped signal handling, so restarting a container also
restarts its watcher. `./run restart-watcher frey` restarts Frey's watcher.

Local frontend/backend environment files are prepared from
`Env/.env.development`; optional `Env/.env.development.local` values are appended.
Normal startup never rewrites lockfiles. Use `./run deps --update [SERVICE...]`
when intentionally updating dependency manifests/lockfiles. `./run deps` performs
locked installation. Development startup reinstalls only the local `tsclients`
package, so generated clients and removed files stay current. Registry packages
are reused from the shared pnpm store; registry metadata also persists in that
volume. Dependency installation uses two shared slots across containers to limit
startup memory use, including production runtime installs. Slots are released
automatically when installers exit. Missing packages or metadata are fetched when necessary, without forcing
a reinstall of the complete dependency tree. Fenrir's optional browser dependencies are installed in the
e2e flow. `./run build-base` rebuilds shared tooling. Rebuild dependent images
after base changes.

`./run lint` checks formatting without writing and runs at most two checks
concurrently (`LINT_JOBS=4` overrides this). It finishes independent checks after
failures, keeps per-service `tmp` logs and returns failure for missing containers.
`./run format` applies formatting; `./run autofix` also applies lint fixes.
`./run check frey` runs service checks, while `./run check` runs all checks and tests.
Fenrir's checks belong to its optional e2e flow. `./run infra-test` checks runtime
startup behavior and renders all modes/architectures without starting the stack.
It runs Node regression tests and JSON validation in the shared tooling image.
No host Node.js or Python installation is required.

To create an event and fill it with some data, run `./run seed`, `./run seed big-event` or `./run seed tournament` (with `sudo` if required). Note that users are
re-seeded on each command run. To log in as one of the created users, you may need the id and client hash emitted in the console. Note that dump is output in development mode only.
Created users' data is saved to temporary file inside Frey container, so you may also access this data using `./run dump-users`.

A separate [guide about debugging in PhpStorm IDE](./docs/technical/phpstorm.md) is available.

Local port 5532 will available for PostgreSQL connections - if you want to use external pgAdmin3/4 or any other client to access your databases.

Services will be available at:

- http://mimir.pantheon.local for **Mimir** game management API
- http://sigrun.pantheon.local for **Sigrun** public interface
- http://tyr.pantheon.local for **Tyr** mobile interface
- http://frey.pantheon.local for **Frey** user management backend
- http://forseti.pantheon.local for **Forseti** management interface
- http://pga.pantheon.local for pgAdmin4 service, which is run for convenience. You will need to setup initial connections using following credentials:
  - PgAdmin login: `dev@pantheon.dev`
  - Password: `password`
  - Mimir database host: `db.pantheon.local`
  - Mimir database port: `5432`
  - Mimir database user: `mimir`
  - Mimir database password: `pgpass`
  - Frey database host: `db.pantheon.local`
  - Frey database port: `5432`
  - Frey database user: `frey`
  - Frey database password: `pgpass`
- http://grafana.pantheon.local for grafana monitoring, which is also run for convenience.
  - Login: `admin`
  - Password: `admin` (Grafana will ask to change it on first login)
  - Set up Prometheus data source with `http://hugin.pantheon.internal:9090` as prometheus host
  - Import some dashboards from `Hugin/dashboards` to view the results
- http://dozzle.pantheon.local for docker logs viewer.

**Mimir** and **Frey** use [twirp](https://github.com/twitchtv/twirp) interface to communicate with other services.
See protocol description files in `Common` folder.
Please note:

- If you change the protocols, you should run `./run proto-gen` in root repo folder to regenerate all protocol related code.
- You always should change the proto files and never should change the generated code by hand.

#### Upgrade to Mimir v2 and Frey v2

Please see UPDATE.md for details.

#### Service tests

Run `./run test` from the root to execute every existing service suite: Tyr,
Frey, Mimir, Gullveig, Meili, Hermod, Hugin, Forseti, Sigrun, Bragi, Njord and Skadi. The runner
attempts all suites even after a failure and returns a failing exit status if
any suite fails or its container is missing. `./run test --verbose` covers the same
services. Skirnir currently has no test files. GitHub Actions runs
these suites independently of lint results after dependency and migration setup;
Fenrir's lint, formatting, type checks, and Playwright tests run in the separate
e2e workflow. The service-check workflow prepares one shared container
environment for the application services and reports their lint, formatting,
type checks, tests, and overall line coverage per service in the Actions summary
and an updated PR comment. Coverage is collected during the same test run;
missing reports are shown as unavailable. The
`service-check-results` artifact contains individual check logs. Fork PRs receive
the summary and artifact; their read-only token cannot post the comment. The e2e
workflow publishes its own summary and separate updated PR comment with setup,
Fenrir code-check, and Playwright results; logs are in `e2e-check-results` and
`playwright-report`. Both workflows run on pushes and manual dispatches; opening
or reopening a PR does not start another run. Comments are posted when an open
PR exists at reporting time; otherwise results remain in the Actions summary.
Each workflow removes its previous bot report at startup, then publishes fresh
results once its checks finish. Runs for an outdated PR head cannot change the
comments.

#### End-to-end tests

Pantheon services include e2e testing framework based on Playwright. To run it locally, make sure pantheon development
environment is running (`./run dev`) and use `./run e2e dev` command in separate terminal window. Note that it will run tests against
development build, so no SSR is tested locally. This starts only Fenrir with the development environment; it does not rebuild or recreate the application services.

To test the production images and their startup behavior, follow [Testing production images locally](#testing-production-images-locally).
For the source-mounted CI flow, stop development and run:

```
./run e2e prepare
./run exec Fenrir env SKADI_EXPECT_MODE=production bash tasks.sh run skadi-startup.spec.ts --no-deps --workers=1 --retries=0
./run e2e skadi
PANTHEON_STACK_MODE=source ./run e2e run
```

This flow uses `Env/.env.e2e` and `.pantheon.internal` hosts. It first checks
Skadi's compiled production startup, including the embedded login form and the
absence of inspection hooks. `e2e skadi` then recreates Skadi with its Vite
server for canvas inspection and source-module fixtures, and recreates compiled
Mimir with tournament notifications enabled. The override applies only to Mimir;
frontend rollout flags stay off for public coverage. Other services retain
their compiled production builds. It requires the source stack from `e2e prepare`
and keeps existing ports. The `.pantheon.local` hosts proxy development servers
and require `./run dev`.
For account-backed cases, configure an existing fixture superadmin in the ignored `Fenrir/.env.e2e.local` file as described in [Fenrir's README](Fenrir/README.md).
GitHub CI bootstraps the default administrator in its fresh test database and uses it only to create ordinary fixture accounts through Frey's guarded e2e API.

Remember to remove all the files created during the run before committing changes.

#### Email agent

Pantheon provides container with pre-installed email agent (Hermod). You can view last sent email in CLI using `./run dump-last-mail` command.
This is useful to test registration and password recovery, because emails sent from the developer environment will most likely be rejected
by target email relay (e.g. gmail rejects it in 100% of cases).

#### Notifications agent

Pantheon supports realtime notifications (currently only via Telegram, but Discord may also be added soon).
To use this functionality you should register a bot in Telegram and set its nickname and secret token in Env/.env.production:

```
BOT_TOKEN=yourtoken
VITE_BOT_NICKNAME=bot_nickname
```

After that your users should open the bot, start the conversation and follow the link it sends. After pressing
the confirmation button, bot will be enabled for this particular user.

### Podman notes

- Please make sure you have `ip_tables` module inserted into your kernel on the host. Otherwise, containers will fail to start.
- Trying to stop a single service container will result in also stopping all containers it depends on. Docker has no such issue.
- Setting proper subuid/subgid for current user is recommended: `sudo usermod --add-subuids 100000-165535 --add-subgids 100000-165535 $USER`.
- Podman setup may conflict with apparmor policies. You may want either to disable apparmor service or to allow read-write access to pantheon directory for everybody.
- Podman storage settings may cause errors in overlay management, so you might want to erase the config file: `sudo rm -f /etc/containers/storage.conf`.
- In case of any other problems you might also try resetting podman to system defaults by running `podman system reset -f`. CAUTION: This will delete all running containers, images and volumes.
- Development environment special notes:
  - For dev mode, when running podman in rootless mode (which is default), make sure you set `net.ipv4.ip_unprivileged_port_start=80` in your `/etc/sysctl.conf` to allow binding on port 80, otherwise reverse proxy won't be able to start when you run `./run dev`.

Basic all-in-one script for all the notes above:

```
sudo aa-teardown || true
sudo usermod --add-subuids 100000-165535 --add-subgids 100000-165535 $USER
sudo systemctl disable --now apparmor.service
sudo rm -f /etc/containers/storage.conf || true
podman system reset -f
sudo podman system reset -f
```

### Pull requests

Any pull request should pass all current code style checks; also all unit tests should pass. Don't forget to run
`./run check` (with `sudo` if required) before sending your pull request. To fix all code style issues automatically
run `./run autofix` (also `sudo` may be required).

To create a PR fro existing issue using Codex, use `Use $github-issue-branch for issue #123` prompt.

### External services

One may want to use Pantheon API in some own external service. Please make sure you have protoc v3.21.9-r0 so generated
binary code matches our protocol version.

### License

All Pantheon code except protocol files is licensed under the GNU GPL v3 License. See the LICENSE file for details.
Protocol files are licensed under the Apache License, Version 2.0. See the LICENSE file in Common/proto folder for details.

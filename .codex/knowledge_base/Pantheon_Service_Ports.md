# Pantheon service ports

Skadi entries checked against repository configuration after retiring the Babylon client; other entries were checked on 3 November 2026. These are configured ports, not a snapshot of running listeners. Paths and source links are relative to this document. Consult this reference before applying changes, verify affected configuration, and update the tables when assignments change.

## Network and host ports

Services communicate on the Compose `internal_net` network (normally `pantheon_internal_net`) using container DNS names and **container ports**. Host publications are separate: for example, Mimir is `http://mimir.pantheon.internal:80` inside the network and `http://127.0.0.1:4001` on the host. Development `.pantheon.local` aliases route to development processes; `.pantheon.internal` names route to production handlers in service Nginx configurations.

The table follows [shared Compose](../../compose.yaml), the source of truth for common port mappings. [Development Compose](../../compose.dev.yaml) adds debugger publications; the same overlays serve AMD64 and ARM64. The old architecture filenames are compatibility includes. Every publication below binds to `127.0.0.1` except the local reverse proxy, published as `80:80` by [local Compose](../../compose.local.yaml).

| Service | Container DNS name | Container port | Host port | Purpose |
| --- | --- | --- | --- | --- |
| Mimir | `mimir.pantheon.internal` | 80 | 4001 | Game API via Nginx |
| Sigrun | `sigrun.pantheon.internal` | 80 | 4002 | Public ratings/statistics site via Nginx |
| Tyr | `tyr.pantheon.internal` | 80 | 4003 | Mobile interface via Nginx |
| Frey | `frey.pantheon.internal` | 80 | 4004 | Identity API via Nginx |
| Forseti | `forseti.pantheon.internal` | 80 | 4005 | Administration interface via Nginx |
| Bragi | `bragi.pantheon.internal` | 80 | 4006 | Landing site via Nginx |
| Hermod | `hermod.pantheon.internal` | 80 | 4007 | Mail HTTP endpoint via Nginx |
| Hugin | `hugin.pantheon.internal` | 80 | 4008 | Monitoring/error API via Nginx; `munin.pantheon.internal` alias proxies Prometheus |
| Gullveig | `gullveig.pantheon.internal` | 80 | 4009 | Uploads and file serving via Nginx |
| Skirnir | `skirnir.pantheon.internal` | 80 | 4010 | Notification API via Nginx |
| Fenrir | `fenrir.pantheon.internal` | 80 | 4011 | Playwright UI proxy; Compose `e2e` profile |
| Meili | `meili.pantheon.internal` | 80 | 4012 | GeoIP API via Nginx |
| Njord | `njord.pantheon.internal` | 80 | 4013 | Experimental Socket.IO game server |
| Skadi | `skadi.pantheon.internal` | 80 | 4014 | Canonical Rust/WebAssembly game client via Nginx at `skadi.pantheon.local` |
| PostgreSQL | `db.pantheon.internal` | 5432 | 5532 | Shared database server |
| Redis | `redis.pantheon.internal` | 6379 | 6379 | Cache server |
| pgAdmin | `pgadmin.pantheon.internal` / `pga.pantheon.internal` | 80 | 5632 | Database administration UI |
| Grafana | `grafana.pantheon.internal` | 3000 | 3000 | Monitoring UI |
| cAdvisor | `cadvisor.pantheon.internal` | 8080 | 8080 | Container metrics |
| PostgreSQL exporter | `dbwatcher.pantheon.internal` | 9187 | 9187 | Database metrics |
| Dozzle | `dozzle.pantheon.internal` | 8080 | 8050 | Container log UI |
| Development reverse proxy | `pantheon-reverse-proxy-container` | 80 | 80 | Hostname routing into the container network |

The [development reverse proxy](../../Common/ReverseProxy/nginx.conf) forwards ordinary service hostnames to port 80, Grafana to 3000, and Dozzle to 8080. Its lifecycle is managed by Compose through [the shared runner](../../run); its publication is in [local Compose](../../compose.local.yaml). The fixed container name `pantheon-reverse-proxy-container` is preserved, and the runner replaces an older standalone proxy when switching. An external production reverse proxy may listen on 80/443; those are deployment entry points, not application worker ports.

## Processes inside service containers

These ports are not separately host-published by Compose unless listed in the next section. Nginx connects to the local workers. Production worker ranges are inclusive. Mimir, Sigrun and Bragi use six workers each; Frey uses eight; Hugin and Meili use four each; Gullveig, Skirnir and Hermod each run one production worker.

| Service | Development process port | Production process port(s) | Configuration sources |
| --- | --- | --- | --- |
| Njord | 4013 | 41131 | [Nginx](../../Njord/njord-container.nginx.conf), [Supervisor](../../Njord/supervisord.conf), [server](../../Njord/app/server/index.ts) |
| Skadi | 4014 (Vite, Rust Wasm package built at startup) | Static files on Nginx port 80 | [Vite](../../Skadi/vite.config.mjs), [development proxy](../../Skadi/skadi-development.nginx.conf), [static Nginx](../../Skadi/skadi-container.nginx.conf) |
| Mimir | 4001 | 41011–41016 | [Nginx](../../Mimir/mimir-container.nginx.conf), [Supervisor](../../Mimir/supervisord.conf), [server](../../Mimir/src/server.ts) |
| Frey | 4004 | 41041–41048 | [Nginx](../../Frey/frey-container.nginx.conf), [Supervisor](../../Frey/supervisord.conf), [environment loader](../../Frey/app/helpers/env.ts) |
| Sigrun | 4002 (Vite) | 41021–41026 (SSR) | [Vite](../../Sigrun/vite.config.ts), [Nginx](../../Sigrun/sigrun-container.nginx.conf), [Supervisor](../../Sigrun/supervisord.conf) |
| Bragi | 4008 (Vite) | 41081–41086 (SSR) | [Vite](../../Bragi/vite.config.ts), [Nginx](../../Bragi/bragi-container.nginx.conf), [Supervisor](../../Bragi/supervisord.conf) |
| Tyr | 4003 (Vite) | Static files on Nginx port 80 | [Vite](../../Tyr/vite.config.ts), [Nginx](../../Tyr/tyr-container.nginx.conf) |
| Forseti | 4007 (Vite) | Static files on Nginx port 80 | [Vite](../../Forseti/vite.config.ts), [Nginx](../../Forseti/forseti-container.nginx.conf) |
| Skirnir | 4015 | 41151 | [Nginx](../../Skirnir/skirnir-container.nginx.conf), [Supervisor](../../Skirnir/supervisord.conf), [server](../../Skirnir/app/server.ts) |
| Fenrir | 4017 (Playwright UI, when started) | No application production worker | [tasks.sh](../../Fenrir/tasks.sh), [Nginx](../../Fenrir/fenrir-container.nginx.conf) |
| Gullveig | 4009 | 41091 | [Nginx](../../Gullveig/gullveig-container.nginx.conf), [Supervisor](../../Gullveig/supervisord.conf), [server](../../Gullveig/src/server.ts) |
| Meili | 4012 | 41121–41124 | [Nginx](../../Meili/meili-container.nginx.conf), [Supervisor](../../Meili/supervisord.conf), [server](../../Meili/src/server.ts) |
| Hermod | 4007 | 41071 | [Nginx](../../Hermod/hermod-container.nginx.conf), [Supervisor](../../Hermod/configs/supervisord.conf), [server](../../Hermod/src/server.ts) |
| Hugin | 4008 | 41081–41084 | [Nginx](../../Hugin/hugin-container.nginx.conf), [Supervisor](../../Hugin/supervisord.conf), [server](../../Hugin/src/server.ts) |
| Hugin Prometheus | 9090 | 9090 | [Supervisor](../../Hugin/supervisord.conf), [Munin Nginx virtual host](../../Hugin/hugin-container.nginx.conf) |
| Hugin node exporter | 9100 | 9100 | [Supervisor](../../Hugin/supervisord.conf), [scrape targets](../../Hugin/config/prometheus_partial_config.conf) |
| Hermod SMTP | 25; 587 submission declared by image | Same; submission depends on mail setup | [Dockerfile](../../Hermod/Dockerfile), [mail setup](../../Hermod/scripts/common-run.sh); neither port is host-published by [development Compose](../../compose.dev.yaml) |
| Hermod OpenDKIM | 8891 (localhost) | 8891 (localhost) | [OpenDKIM configuration](../../Hermod/configs/opendkim.conf) |

Standalone SSR launchers default to Sigrun 4102 and Bragi 4108 when `PORT` is absent ([Sigrun](../../Sigrun/server.js), [Bragi](../../Bragi/server.js)); Supervisor overrides them with the production ranges above. Skirnir's production Supervisor sets `SKIRNIR_PORT=41151`; its server otherwise defaults to 4015. Environment overrides can change process ports, so keep callers and proxy upstreams aligned.

## Tests, debugging, and process control

| Service | Port(s) | Purpose and publication | Configuration sources |
| --- | --- | --- | --- |
| Mimir | 4201 | Development Node inspector; host-published at the same port | [tasks.sh](../../Mimir/tasks.sh), [development Compose](../../compose.dev.yaml) |
| Mimir | 4301 | HTTP test server; host-published at the same port. Also mentioned as an optional cron inspector, so these uses must not run together. | [Test server](../../Mimir/src/tests/testserver.ts), [Supervisor comment](../../Mimir/supervisord.conf), [development Compose](../../compose.dev.yaml) |
| Mimir | 4401 | Test-server Node inspector; host-published at the same port | [tasks.sh](../../Mimir/tasks.sh), [development Compose](../../compose.dev.yaml) |
| Mimir | 4501 | Optional Vitest inspector in a optional test debug command; host-published at the same port | [tasks.sh](../../Mimir/tasks.sh), [development Compose](../../compose.dev.yaml) |
| Frey | 4204 | Development Node inspector; host-published at the same port | [tasks.sh](../../Frey/tasks.sh), [development Compose](../../compose.dev.yaml) |
| Frey | 4304 | HTTP test server; no host publication | [Test server](../../Frey/app/tests/testserver.ts) |
| Frey | 4404 | Test-server Node inspector; host-published at the same port | [tasks.sh](../../Frey/tasks.sh), [development Compose](../../compose.dev.yaml) |
| Frey | 4504 | Published reservation; no corresponding listener found in current service launch commands | [development Compose](../../compose.dev.yaml) |
| Njord | 30018 | Supervisor control bound to container localhost; supervises server and Redis game consumer clusters | [Supervisor](../../Njord/supervisord.conf) |
| Mimir, Frey | 9001 | Supervisor HTTP control bound to container localhost; no host publication | Respective `supervisord.conf` |
| Bragi | 30012 | Supervisor HTTP control bound to container localhost; no host publication | [Supervisor](../../Bragi/supervisord.conf) |
| Skirnir | 30013 | Supervisor HTTP control bound to container localhost; no host publication | [Supervisor](../../Skirnir/supervisord.conf) |
| Sigrun | 30014 | Supervisor HTTP control bound to container localhost; no host publication | [Supervisor](../../Sigrun/supervisord.conf) |
| Gullveig | 4209 | Development Node inspector; host-published on `127.0.0.1` at the same port | [tasks.sh](../../Gullveig/tasks.sh), [development Compose](../../compose.dev.yaml) |
| Gullveig | 30015 | Supervisor HTTP control bound to container localhost; no host publication | [Supervisor](../../Gullveig/supervisord.conf) |
| Hugin | 30016 | Supervisor HTTP control bound to container localhost; no host publication | [Supervisor](../../Hugin/supervisord.conf) |
| Meili | 4212 | Development Node inspector; host-published on `127.0.0.1` at the same port | [tasks.sh](../../Meili/tasks.sh), [development Compose](../../compose.dev.yaml) |
| Meili | 30017 | Supervisor HTTP control bound to container localhost; no host publication | [Supervisor](../../Meili/supervisord.conf) |
| Hermod | 4207 | Development Node inspector; host-published on `127.0.0.1` at the same port | [tasks.sh](../../Hermod/tasks.sh), [development Compose](../../compose.dev.yaml) |
| Hermod | 30018 | Supervisor HTTP control bound to container localhost; no host publication | [Supervisor](../../Hermod/configs/supervisord.conf) |
| Hugin | 4208 | Development Node inspector; host-published on `127.0.0.1` at the same port | [tasks.sh](../../Hugin/tasks.sh), [development Compose](../../compose.dev.yaml) |

Compose publishes Mimir 4201/4301/4401/4501 and Frey 4204/4404/4504 on all host interfaces for both TCP and UDP. The actual HTTP/Node inspector listeners use TCP; a published UDP mapping does not imply a UDP listener.

## Applying changes

- Check the owning service's Nginx upstreams, process entry point, Supervisor configuration, tasks.sh, and callers before changing a port.
- Keep host ports, container ports, and container-local worker ports distinct. Reusing a number in separate containers is normal; reusing a listening port in one container can conflict.
- Apply common mapping changes in `compose.yaml` and debugger changes in `compose.dev.yaml`. Run `./run infra-test` to render all three modes for both architectures and verify ports, source-mount boundaries, and persistent volume names. Update environment examples and reverse-proxy examples when affected, without copying secrets into this document.
- Update this reference alongside configuration changes. Follow [root validation guidance](../../AGENTS.md); documentation checks alone do not establish runtime connectivity.

Njord uses sticky Socket.IO routing inside its server cluster. Both server and game-consumer clusters honor `NJORD_WORKERS` (default at most four per cluster). Its game consumers have no HTTP listener and are checked through Supervisor.

Njord's AI and scoring packages (`rs-mahjong-bot-node`, `riichi-rs-node`), Mimir's
`mahjong-seatings-rs-node` and Skadi's `riichi-rs-bundlers` install from npm using
the owning service's manifest and lockfile. Development, source, image and benchmark
modes use these installed packages without neighboring checkouts or extra BuildKit
contexts. They add no listeners or ports.

## Disposable multiplayer test listener

Decision clocks and RTT probing use the existing Njord Socket.IO connection;
they add no listener, publication, or proxy route. The multiplayer timing fixture
continues to use the OS-assigned internal port described below.

Skadi/tests/multiplayer.sh starts Njord/app/tests/multiplayerServer.ts inside the
Njord development container. It binds port 0 and reports the OS-assigned internal
port to Fenrir; no static port or host publication is added. It uses the configured
Redis instance with a unique njord-test namespace and a fixture Frey authorizer.
The fixture is a separate executable excluded from production builds. Shared
Compose ports and debugger publications remain unchanged.

Skadi/tests/pwa.sh also uses disposable listeners: Vite preview binds port 0 inside
Skadi, and the Fenrir PWA test proxies it through an OS-assigned loopback port for
a secure browser context. Both listeners stop after the check. This adds no
static assignment, host publication, or proxy configuration.

Pantheon event recording uses Njord → Mimir on the existing internal HTTP URL and `/v2` Twirp routes. No listener or published port was added. Mimir accepts completed history bodies up to 32 MiB in both HTTP proxy configurations.

Skadi owns its assets, browser/controller modules and pnpm dependencies. Its
development/source containers include a pinned Rust toolchain; production images
ship only static output and the existing runtime. The retired Babylon service,
its comparison hostname and source mounts have been removed from development.
Skadi and Database retain read-only access to the shared replay directory; Database
archives its prefix folders alongside the Git-backed database dumps. Skadi's host publication
remains 4014 → 80; no other service's publication changed.

Skadi selects its Nginx configuration in `entrypoint.sh`: an enabled development
watcher uses the Vite proxy; otherwise the canonical local/internal hostnames serve the static
bundle. This also keeps local/source production mode on static output.

After the production startup check, CI runs `./run e2e skadi` to recreate
Skadi with its development watcher and compiled Mimir with tournament-change
notifications enabled through `compose.e2e.yaml`. The backend override is
service-specific; frontend rollout flags remain off. Both Skadi hostnames proxy
to the existing Vite port 4014, including source modules and inspection fixtures.
Mimir retains source-production workers on its existing ports, as do the other
services. The overlay adds no listeners or port publications and ordinary source
mode continues serving static Skadi.

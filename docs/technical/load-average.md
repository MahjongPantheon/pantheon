# Pantheon recurring CPU investigation

Investigated the local Pantheon checkout and development containers on 23 December 2026. Production instance access was not available; the conclusions below distinguish measured local costs from production hypotheses.

## Findings and changes

**Healthchecks perform significant recurring process-startup work.** Each application was starting Node every five seconds; nine production services additionally launched the Python `supervisorctl` CLI. The probe checked Supervisor states and opened TCP connections, rather than exercising application/database RPCs. The unnecessary CLI startup and polling frequency were the principal avoidable costs found here.

The probe now calls Supervisor's existing XML-RPC endpoint directly, supporting both local HTTP (including configured authentication) and the Unix socket used by static services' development watchers. It retains startup failure markers, every required listener, cron supervision, and development worker exclusions. Responses have a total deadline and size limit. No dependency was added.

All three Compose modes now use a 30-second steady interval, with five-second startup probes during a 60-second start period. Three failures mark a running container unhealthy in approximately 90 seconds. This trades slower failure detection for less periodic work; successful startup probes still establish readiness immediately.

**Mimir cron startup was synchronized.** Four job types launched at the same minute boundary, each importing the worker bundle and initializing ORM/Redis independently, including when its queue was empty. Existing per-type exclusion did not prevent different job types competing with each other.

The scheduler now runs one worker at a time, waiting one second after child closure before the next type. A busy cycle skips subsequent minute ticks; it does not accumulate pending cycles. Job failures allow subsequent types to run. Shutdown cancels pending pauses and reaps active children. Existing transaction locks, batch sizes, per-job concurrency, deadlines, and queue semantics are retained. Longer cycles can delay derived statistics and metrics. The change smooths overlapping work; it does not promise to reduce total rebuild CPU.

Worker completion records now include `cpuUserMs`, `cpuSystemMs`, and `maxRssKiB`. These are process totals, including module startup and excluding final service cleanup, so they can identify jobs responsible for the remaining instance peaks.

**The reported continuous server CPU was not reproduced.** The current compiled production server, connected to the local development database with no application traffic, consumed 1.49 ms CPU over 30.006 seconds: approximately **0.005% of one core**. A separate 30-second V8 profile recorded 2,967 idle samples and one inspector sample, with no recurring application JavaScript hot path. Profiling itself raised CPU to approximately 1.04%, so the unprofiled measurement is the idle baseline.

After a real `GetRulesets` RPC initialized Redis and request metrics, an unprofiled 30-second window measured 0.57% CPU. Two subsequent 20-second windows in a fresh warmed process measured 0.006% and 0.81%. A later warmed profile again contained only idle samples and the inspector call. These varying local observations do not establish a sustained 3% hot path or rule out native runtime/GC work on the instances.

The application metrics exporter only schedules work when samples are pending. Its timer is not an idle polling loop. TCP-only health probes do not invoke Mimir RPC middleware. The API does log two lifecycle messages per RPC even in production; their contribution to the reported 3% remains unconfirmed.

**Mimir's Supervisor debug logging also repeated output.** A real local RPC produced three copies of each lifecycle message because Supervisor additionally forwarded its debug log. Mimir's Supervisor log level was changed from `debug` to `warn`, matching the other application services' usual setting, while retaining direct worker stdout/stderr. After rebuilding and recreating the local container, the same RPC succeeded and produced one copy of each message, a 67% reduction in lifecycle-message copies. This addresses redundant container log processing, rather than a demonstrated idle API CPU loop.

## Measurements

Measured inside the same local Mimir development container, using the production Node runtime, real Supervisor, and the same healthcheck command. Three warm-up invocations were followed by 25 measured subprocess invocations. CPU includes the Node child and its reaped descendants, measured with Python `resource.getrusage(RUSAGE_CHILDREN)`. Other development services were running, so timings are local observations rather than production capacity estimates.

| Metric | Before | After |
| --- | ---: | ---: |
| Healthcheck median CPU per invocation | 330.335 ms | 168.519 ms |
| Healthcheck mean CPU per invocation | 380.148 ms | 172.530 ms |
| Healthcheck median elapsed time | 328.106 ms | 157.354 ms |
| Steady probe interval | 5 s | 30 s |
| Projected median probe CPU per minute, per Mimir container | 3,964 ms | 337 ms |

The measured per-invocation CPU reduction is **49%**. Combining that with the sixfold interval increase projects **91.5% less steady probe CPU** for this Mimir container. This is not a measured reduction in whole-host CPU or load average; other services, production hardware, and production traffic will differ.

A separate compiled-worker startup experiment held all four advisory locks in the test database, so workers initialized and exited without processing or mutating jobs. Four simultaneous workers used 5,912 CPU-ms in 1,215 elapsed ms, with four workers active at once. The original serial comparison with five-second pauses used 5,247 CPU-ms over 19,290 elapsed ms, with one active worker at a time. This single paired experiment confirms the overlapping startup burst; cache/order effects mean the CPU-total difference is not a reliable improvement estimate. These experiment timings predate the subsequent change to a one-second pause. The compiled scheduler smoke test separately verified the production artifacts at the time of the experiment.

## Validation

- All 33 repository lint, format, and type checks passed.
- The full Mimir suite passed: 1,162 tests passed, 12 skipped. Combined coverage met all required 85% thresholds (95.81% lines, 91.47% statements, 87.06% functions, 86.15% branches).
- Compiled production API, worker initialization, and four-worker scheduler smoke checks passed against the test database.
- Infrastructure checks passed: 81 tests passed, one optional Zsh test skipped; all Compose modes and both architectures verified.
- All eleven development application containers were healthy. Stopping the local cron made readiness fail; restarting it restored readiness. HTTP authentication and Unix-socket handling, RPC failures, response bounds, deadlines, job spacing, overlap skipping, failure continuation, and shutdown have regression coverage.
- Rebuilding and recreating the Mimir development container restored healthy startup, adopted the 30-second/5-second probe cadence in Docker, and preserved a successful API response with single-copy lifecycle logs.

## Production follow-up

1. Correlate load-average peaks, per-container CPU, I/O wait, CPU pressure, and cron timestamps across several minute boundaries. Linux load also includes tasks waiting uninterruptibly, so a load peak alone does not establish a CPU bottleneck.
2. Read the new worker CPU and duration records alongside processed counts and queue size. Watch for growing queues after serialization; long cycles can reduce processing frequency.
3. Measure API worker CPU over an interval after warm-up, alongside RPC rates and per-method durations. Process-lifetime `%CPU` can include startup cost; use interval measurements to assess sustained CPU.
4. If the reported 3% persists without requests, profile that actual deployed process/version. The local idle result does not explain an instance with different configuration, traffic, runtime tooling, or code.

Deployment requires updated service images (the shared runtime is copied into images) and container recreation to adopt the Compose cadence. No production deployment was performed.

/*
 * This file is part of Pantheon.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

import { appendFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { setTimeout as delay } from 'node:timers/promises';
import { BotClient } from './BotClient';
import { parseConfig, type Config } from './config';
import { loadAccounts } from './accounts';
import { Metrics } from './metrics';
import { BenchmarkError, benchmarkErrorMessage, fileFailure } from './errors';

async function main() {
  let config: Config;
  try {
    config = parseConfig(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Invalid benchmark options');
    process.exitCode = 1;
    return;
  }
  if (config.help) {
    console.log(`Njord Socket.IO benchmark (run from the repository root):
  ./run benchmark --bots 16 --create-accounts benchmark.local/accounts.json
  ./run benchmark --bots 16 --accounts benchmark.local/accounts.json

--bots N                 Concurrent players, multiple of 4 (default 4)
--url URL                Njord origin (default http://njord.pantheon.local)
--add-host HOST=IP        Pin a hostname inside the generator (repeatable; ./run only)
--accounts FILE          JSON array of {personId, authToken}; uses first N
--create-accounts FILE   Create N development accounts; save tokens in a NEW file
--frey-url URL           Development Frey origin (default http://frey.pantheon.local)
--lobby ID               Lobby to join (default 0)
--duration SECONDS       Load phase, including connection ramp (default 300)
--sessions N             Drain after N completed table sessions; 0 = run for duration
--think-min-ms MS        Minimum thinking delay (default 500)
--think-max-ms MS        Maximum thinking delay (default 2000); both 0 = stress
--ramp-ms MS             Delay between client connections (default 100)
--drain-seconds SECONDS  Allow active sessions to finish after load phase (default 1800)
--timeout-seconds SEC    Fail if a bot stops receiving game progress (default 120)
--report-seconds SEC     JSON progress interval (default 10)
--output FILE            Also write JSONL reports to a NEW file

Runs in a separate container; installed Njord source dependencies must be available.
Paths are relative to Njord; benchmark.local/ is writable and persists on the host.
The original ./run task Njord benchmark command also uses the separate container.
See Njord/README.md.
SIGINT/SIGTERM stop new sessions and drain. A second signal disconnects immediately.`);
    return;
  }
  if (config.rampMs * (config.bots - 1) >= config.durationMs)
    throw new BenchmarkError(
      'Connection ramp must fit within --duration. Reduce --ramp-ms or increase --duration.'
    );
  if (config.output) {
    try {
      writeFileSync(config.output, '', { flag: 'wx', mode: 0o600 });
    } catch (error) {
      throw fileFailure('create report', config.output, error);
    }
  }
  const accounts = await loadAccounts(config).catch((error: unknown) => {
    // A failed setup must not leave its newly reserved empty report blocking retries.
    if (config.output) {
      try {
        unlinkSync(config.output);
      } catch {
        /* Preserve the original setup failure. */
      }
    }
    throw error;
  });
  const metrics = new Metrics();
  const loop = monitorEventLoopDelay({ resolution: 20 });
  loop.enable();
  const cpuStart = process.cpuUsage();
  const clients: BotClient[] = [];
  let drainingAt: number | undefined;
  let forced = false;
  let failed = false;
  let reason = 'duration';
  const drain = (why: string) => {
    if (drainingAt !== undefined) return;
    drainingAt = Date.now();
    reason = why;
    console.error(`Draining active sessions (${why})`);
    clients.forEach((client) => client.cancelQueue());
  };
  const signal = () => {
    if (drainingAt !== undefined) forced = true;
    else drain('signal');
  };
  process.on('SIGINT', signal);
  process.on('SIGTERM', signal);
  const fail = (message: string) => {
    metrics.errors++;
    failed = true;
    console.error(message);
    forced = true;
    reason = 'error';
  };
  let previous = { at: metrics.startedAt, actions: 0, rounds: 0, sessions: 0 };
  function report(final: boolean) {
    const now = Date.now();
    const seconds = Math.max(0.001, (now - previous.at) / 1000);
    const cpu = process.cpuUsage(cpuStart);
    const record = {
      type: final ? 'summary' : 'progress',
      at: new Date(now).toISOString(),
      elapsedSeconds: (now - metrics.startedAt) / 1000,
      phase: drainingAt === undefined ? 'load' : 'drain',
      ...(final ? { reason, success: !failed } : {}),
      config: {
        bots: config.bots,
        lobby: config.lobby,
        durationMs: config.durationMs,
        thinkMinMs: config.thinkMinMs,
        thinkMaxMs: config.thinkMaxMs,
        rampMs: config.rampMs,
      },
      connectedBots: clients.filter((client) => client.socket.connected).length,
      activeSessions: metrics.active.size,
      sessionsStarted: metrics.sessionsStarted,
      sessionsCompleted: metrics.sessionsCompleted,
      roundsCompleted: metrics.roundsCompleted,
      actionsSent: metrics.actionsSent,
      snapshots: metrics.snapshots,
      errors: metrics.errors,
      actionsPerSecond: (metrics.actionsSent - previous.actions) / seconds,
      roundsPerSecond: (metrics.roundsCompleted - previous.rounds) / seconds,
      sessionsPerSecond: (metrics.sessionsCompleted - previous.sessions) / seconds,
      auth: metrics.authMs.summary(),
      matchmaking: metrics.matchmakingMs.summary(),
      serverMeasuredRtt: metrics.rttMs.summary(),
      decisionAdvance: metrics.decisionAdvanceMs.summary(),
      sessionDuration: metrics.sessionMs.summary(),
      generator: {
        rssMiB: process.memoryUsage().rss / 1024 / 1024,
        cpuPercent: ((cpu.user + cpu.system) / Math.max(1, (now - metrics.startedAt) * 1000)) * 100,
        eventLoopP99Ms: loop.percentile(99) / 1e6,
        eventLoopMaxMs: loop.max / 1e6,
      },
    };
    console.log(JSON.stringify(record));
    if (config.output) {
      try {
        appendFileSync(config.output, `${JSON.stringify(record)}\n`);
      } catch (error) {
        throw fileFailure('write report', config.output, error);
      }
    }
    loop.reset();
    previous = {
      at: now,
      actions: metrics.actionsSent,
      rounds: metrics.roundsCompleted,
      sessions: metrics.sessionsCompleted,
    };
  }
  let reporter: ReturnType<typeof setInterval> | undefined;
  try {
    reporter = setInterval(() => {
      try {
        report(false);
      } catch (error) {
        fail(benchmarkErrorMessage(error));
      }
    }, config.reportMs);
    for (const account of accounts) {
      if (forced || drainingAt !== undefined) break;
      const client = new BotClient(
        account,
        config,
        metrics,
        () => !forced && drainingAt === undefined,
        fail
      );
      clients.push(client);
      client.start();
      if (config.rampMs) await delay(config.rampMs);
    }
    for (;;) {
      if (forced) break;
      const now = Date.now();
      if (drainingAt === undefined && now - metrics.startedAt >= config.durationMs)
        drain('duration');
      if (config.sessions && metrics.sessionsCompleted >= config.sessions) {
        drain('sessions');
      }
      if (drainingAt !== undefined) {
        if (!clients.some((client) => client.matchId !== undefined || client.waitingForMatch))
          break;
        if (now - drainingAt >= config.drainMs) {
          failed = true;
          reason = 'drain-timeout';
          break;
        }
      }
      const stalled = clients.find(
        (client) =>
          (drainingAt === undefined || client.matchId) &&
          now - client.lastProgress > config.timeoutMs
      );
      if (stalled) fail('A bot stalled waiting for authentication, matchmaking or game progress');
      await delay(100);
    }
  } finally {
    clearInterval(reporter);
    process.off('SIGINT', signal);
    process.off('SIGTERM', signal);
    if (metrics.active.size || !metrics.sessionsCompleted) failed = true;
    try {
      report(true);
    } finally {
      clients.forEach((client) => client.stop());
      loop.disable();
    }
  }
  if (failed) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(`Benchmark failed: ${benchmarkErrorMessage(error)}`);
  process.exitCode = 1;
});

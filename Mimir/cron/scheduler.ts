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

import { ChildProcess, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { JobName } from './jobs.js';

function launchWorker(name: JobName) {
  const source = import.meta.url.endsWith('.ts');
  const worker = fileURLToPath(new URL(source ? './worker.ts' : './worker.js', import.meta.url));
  return spawn(process.execPath, [...(source ? ['--import', 'tsx'] : []), worker, name], {
    stdio: 'inherit',
  });
}

export class JobScheduler {
  private readonly running = new Map<JobName, Promise<void>>();
  private readonly terminators = new Set<() => void>();
  private stopping = false;
  private cycle?: Promise<void>;
  private resume?: () => void;

  constructor(
    private readonly timeoutMs = 300_000,
    private readonly graceMs = 5_000,
    private readonly launch: (name: JobName) => ChildProcess = launchWorker,
    private readonly pauseMs = 1_000
  ) {}

  async runCycle(names: readonly JobName[]) {
    // Skip ticks rather than accumulating a backlog when a cycle takes a minute.
    if (this.stopping || this.cycle) return;
    this.cycle = this.executeCycle(names);
    try {
      await this.cycle;
    } finally {
      this.cycle = undefined;
    }
  }

  private async executeCycle(names: readonly JobName[]) {
    for (const [index, name] of names.entries()) {
      if (this.stopping) break;
      try {
        await this.run(name);
      } catch (error) {
        console.error(JSON.stringify({ job: name, status: 'failed', error: String(error) }));
      }
      if (!this.stopping && index < names.length - 1) {
        await new Promise<void>((resolve) => {
          const timer = setTimeout(() => {
            this.resume = undefined;
            resolve();
          }, this.pauseMs);
          this.resume = () => {
            clearTimeout(timer);
            this.resume = undefined;
            resolve();
          };
        });
      }
    }
  }

  async run(name: JobName) {
    if (this.stopping || this.running.has(name)) {
      console.log(JSON.stringify({ job: name, status: 'skipped', reason: 'scheduler-busy' }));
      return;
    }
    const execution = this.execute(name);
    this.running.set(name, execution);
    try {
      await execution;
    } finally {
      this.running.delete(name);
    }
  }

  async stop() {
    this.stopping = true;
    this.resume?.();
    this.terminators.forEach((terminate) => terminate());
    await Promise.allSettled(this.running.values());
    await this.cycle;
  }

  private execute(name: JobName) {
    return new Promise<void>((resolve, reject) => {
      const child = this.launch(name);
      const startedAt = Date.now();
      let timedOut = false;
      let spawnError: Error | undefined;
      let killTimer: ReturnType<typeof setTimeout> | undefined;
      const terminate = () => {
        if (killTimer) return;
        child.kill('SIGTERM');
        killTimer = setTimeout(() => child.kill('SIGKILL'), this.graceMs);
      };
      this.terminators.add(terminate);
      const deadline = setTimeout(() => {
        timedOut = true;
        terminate();
      }, this.timeoutMs);
      child.on('error', (error) => {
        spawnError = error;
      });
      child.once('close', (code, signal) => {
        clearTimeout(deadline);
        clearTimeout(killTimer);
        this.terminators.delete(terminate);
        console.log(
          JSON.stringify({
            job: name,
            status: 'exited',
            code,
            signal,
            timedOut,
            durationMs: Date.now() - startedAt,
          })
        );
        if (timedOut) {
          reject(new Error(`Cron job ${name} exceeded ${this.timeoutMs}ms`));
        } else if (spawnError || code !== 0) {
          reject(spawnError ?? new Error(`Cron job ${name} exited with ${signal ?? code}`));
        } else {
          resolve();
        }
      });
    });
  }
}

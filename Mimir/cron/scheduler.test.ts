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

import { vi } from 'vitest';
import { ChildProcess, spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { JobScheduler } from './scheduler.js';

function createChild() {
  const child = new EventEmitter() as ChildProcess;
  child.kill = vi.fn<ChildProcess['kill']>().mockReturnValue(true);
  return child;
}

afterEach(() => vi.useRealTimers());

it('runs a cycle serially with pauses, skips overlapping ticks, and continues after failure', async () => {
  vi.useFakeTimers();
  const children = [createChild(), createChild(), createChild()];
  const launch = vi
    .fn<(name: string) => ChildProcess>()
    .mockReturnValueOnce(children[0])
    .mockReturnValueOnce(children[1])
    .mockReturnValueOnce(children[2]);
  const scheduler = new JobScheduler(1000, 100, launch);
  const names = ['achievements', 'playerStats', 'metrics'] as const;
  const cycle = scheduler.runCycle(names);
  expect(launch.mock.calls).toEqual([['achievements']]);
  await scheduler.runCycle(names);
  children[0].emit('exit', 0, null);
  expect(launch).toHaveBeenCalledTimes(1);
  children[0].emit('close', 0, null);
  await vi.advanceTimersByTimeAsync(999);
  expect(launch).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(launch.mock.calls).toEqual([['achievements'], ['playerStats']]);
  children[1].emit('close', 1, null);
  await vi.advanceTimersByTimeAsync(1000);
  expect(launch.mock.calls).toEqual([['achievements'], ['playerStats'], ['metrics']]);
  children[2].emit('close', 0, null);
  await cycle;
  expect(vi.getTimerCount()).toBe(0);
  await scheduler.runCycle([]);
});

it('cancels a cycle pause immediately on shutdown and never launches its remaining jobs', async () => {
  vi.useFakeTimers();
  const child = createChild();
  const launch = vi.fn<() => ChildProcess>().mockReturnValue(child);
  const scheduler = new JobScheduler(1000, 100, launch);
  const cycle = scheduler.runCycle(['achievements', 'metrics']);
  child.emit('close', 0, null);
  await vi.advanceTimersByTimeAsync(0);
  await scheduler.stop();
  await cycle;
  await scheduler.runCycle(['metrics']);
  expect(launch).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

it('terminates and reaps the active cycle child before completing shutdown', async () => {
  const child = createChild();
  const launch = vi.fn<() => ChildProcess>().mockReturnValue(child);
  const scheduler = new JobScheduler(1000, 100, launch);
  const cycle = scheduler.runCycle(['achievements', 'metrics']);
  const stopping = scheduler.stop();
  expect(child.kill).toHaveBeenCalledWith('SIGTERM');
  child.emit('close', null, 'SIGTERM');
  await Promise.all([stopping, cycle]);
  expect(launch).toHaveBeenCalledTimes(1);
});

it('skips duplicate executions until the child closes, while allowing other job types', async () => {
  const children = [createChild(), createChild(), createChild()];
  const launch = vi
    .fn<(name: string) => ChildProcess>()
    .mockReturnValueOnce(children[0])
    .mockReturnValueOnce(children[1])
    .mockReturnValueOnce(children[2]);
  const scheduler = new JobScheduler(1000, 100, launch);
  const first = scheduler.run('achievements');
  await scheduler.run('achievements');
  const other = scheduler.run('playerStats');
  expect(launch).toHaveBeenCalledTimes(2);
  children[0].emit('exit', 0, null);
  await scheduler.run('achievements');
  expect(launch).toHaveBeenCalledTimes(2);
  children[0].emit('close', 0, null);
  children[1].emit('close', 0, null);
  await Promise.all([first, other]);
  const next = scheduler.run('achievements');
  expect(launch).toHaveBeenCalledTimes(3);
  children[2].emit('close', 0, null);
  await next;
});

it('escalates a deadline to SIGKILL and retains exclusion until termination', async () => {
  vi.useFakeTimers();
  const child = createChild();
  const launch = vi.fn<() => ChildProcess>().mockReturnValue(child);
  const scheduler = new JobScheduler(1000, 100, launch);
  const execution = scheduler.run('achievements');
  const rejected = expect(execution).rejects.toThrow('exceeded 1000ms');
  await vi.advanceTimersByTimeAsync(1000);
  expect(child.kill).toHaveBeenCalledWith('SIGTERM');
  await vi.advanceTimersByTimeAsync(100);
  expect(child.kill).toHaveBeenCalledWith('SIGKILL');
  await scheduler.run('achievements');
  expect(launch).toHaveBeenCalledTimes(1);
  child.emit('close', null, 'SIGKILL');
  await rejected;
  expect(vi.getTimerCount()).toBe(0);
});

it('reports spawn failures and permits a later attempt', async () => {
  const child = createChild();
  const scheduler = new JobScheduler(1000, 100, () => child);
  const execution = scheduler.run('metrics');
  const rejected = expect(execution).rejects.toThrow('Cannot spawn');
  child.emit('error', new Error('Cannot spawn'));
  child.emit('close', -2, null);
  await rejected;
  const next = scheduler.run('metrics');
  child.emit('close', 0, null);
  await next;
});

it('stops active children, waits for closure, and refuses new executions', async () => {
  const child = createChild();
  const launch = vi.fn<() => ChildProcess>().mockReturnValue(child);
  const scheduler = new JobScheduler(1000, 100, launch);
  const execution = scheduler.run('metrics');
  const rejected = expect(execution).rejects.toThrow('SIGTERM');
  const stopping = scheduler.stop();
  expect(child.kill).toHaveBeenCalledWith('SIGTERM');
  await scheduler.run('achievements');
  expect(launch).toHaveBeenCalledTimes(1);
  child.emit('close', null, 'SIGTERM');
  await Promise.all([rejected, stopping]);
});

it('reaps a real timed-out Node process before completing the execution', async () => {
  let child!: ChildProcess;
  const scheduler = new JobScheduler(100, 100, () => {
    child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)']);
    return child;
  });
  await expect(scheduler.run('metrics')).rejects.toThrow('exceeded 100ms');
  expect(child.signalCode).not.toBeNull();
});

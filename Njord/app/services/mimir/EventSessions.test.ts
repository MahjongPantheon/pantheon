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
import { PantheonSessionPayload } from 'tsclients/proto/mimir.pb';
import { RulesetConfig } from 'tsclients/proto/atoms.pb';
import { RedisClientMock } from '../../util/RedisClient';
import { EventSessions, completedSessions } from './EventSessions';

it('retains failed imports across worker replacement, removes acknowledged imports and skips common games', async () => {
  const redis = new RedisClientMock();
  const events = {
    config: vi.fn(async () => RulesetConfig.initialize()),
    record: vi
      .fn()
      .mockRejectedValueOnce(new Error('Mimir offline'))
      .mockResolvedValue({ sessionHash: 'saved' }),
  };
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const first = new EventSessions(redis, events);
    const data = PantheonSessionPayload.initialize({
      eventId: 12,
      matchId: 'finished',
      history: 'full-history',
    });
    await first.enqueue({ ...data, eventId: 0, matchId: 'common' });
    await first.enqueue(data);
    await vi.waitFor(() => expect(log).toHaveBeenCalledOnce());
    expect(Object.keys(await redis.hGetAll(completedSessions))).toEqual(['finished']);
    const replacement = new EventSessions(redis, events);
    await replacement.flush();
    expect(await redis.hGetAll(completedSessions)).toEqual({});
    expect(events.record.mock.calls).toEqual([[data], [data]]);
  } finally {
    log.mockRestore();
  }
});

it('sends a new result immediately even while another match is waiting for Mimir', async () => {
  const redis = new RedisClientMock();
  let release!: () => void;
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  const events = {
    config: vi.fn(async () => RulesetConfig.initialize()),
    record: vi.fn().mockReturnValueOnce(blocked).mockResolvedValue({ sessionHash: 'saved' }),
  };
  const sessions = new EventSessions(redis, events);
  const first = PantheonSessionPayload.initialize({ eventId: 12, matchId: 'first' });
  const second = { ...first, matchId: 'second' };
  await sessions.enqueue(first);
  const retry = sessions.flush();
  try {
    await sessions.enqueue(second);
    expect(events.record.mock.calls).toEqual([[first], [second]]);
    expect(Object.keys(await redis.hGetAll(completedSessions))).toEqual(['first']);
  } finally {
    release();
    await retry;
  }
  expect(events.record).toHaveBeenCalledTimes(2);
  expect(await redis.hGetAll(completedSessions)).toEqual({});
});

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
import { createClient } from 'redis';
import { RedisClient, RedisClientMock } from './RedisClient';

vi.mock('redis', () => ({ createClient: vi.fn() }));

const connection = {
  close: vi.fn(),
  scanIterator: vi.fn(),
  del: vi.fn(),
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(createClient).mockReturnValue(connection as unknown as ReturnType<typeof createClient>);
});

it('deletes each page of namespaced keys and skips empty scan pages', async () => {
  connection.scanIterator.mockImplementation(async function* () {
    yield [];
    yield ['njord-test:scan:first', 'njord-test:scan:second'];
    yield ['njord-test:scan:last'];
  });
  const redis = new RedisClient('test', 'test', 'localhost', 6379, 'njord-test:scan:');

  await redis.clearNamespace();

  expect(connection.scanIterator).toHaveBeenCalledWith({ MATCH: 'njord-test:scan:*' });
  expect(connection.del.mock.calls).toEqual([
    [['njord-test:scan:first', 'njord-test:scan:second']],
    [['njord-test:scan:last']],
  ]);
});

it('refuses to clear application namespaces', async () => {
  const redis = new RedisClient('test', 'test', 'localhost', 6379, 'njord:');

  await expect(redis.clearNamespace()).rejects.toThrow('Only test namespaces can be cleared');
  expect(connection.scanIterator).not.toHaveBeenCalled();
  expect(connection.del).not.toHaveBeenCalled();
});

it('closes the command, publishing and subscribing connections', async () => {
  const redis = new RedisClient('test', 'test');

  await redis.disconnect();

  expect(createClient).toHaveBeenCalledTimes(3);
  expect(connection.close).toHaveBeenCalledTimes(3);
});

describe('RedisClientMock', () => {
  it('Should store and get value', async () => {
    const client = new RedisClientMock();
    const obj = { kek: 1, lol: '2' };
    await client.set('test1', obj);
    const result = await client.get('test1');
    expect(result).toEqual(obj);
  });

  it('Should store and get hash value', async () => {
    const client = new RedisClientMock();
    const obj = { kek: 1, lol: '2' };
    await client.hSetNX('test2', 'key1', obj);
    const result = await client.hGetAll('test2');
    expect(result).toEqual({ key1: obj });
  });

  it('should store and remove value', async () => {
    const client = new RedisClientMock();
    const obj = { kek: 1, lol: '2' };
    await client.set('test3', obj);
    await client.remove('test3');
    expect(await client.get('test3').catch((e) => e)).toBeInstanceOf(Error);
  });

  it('should increment and decrement value', async () => {
    const client = new RedisClientMock();
    expect(await client.incr('test4')).toEqual(1);
    expect(await client.decr('test4')).toEqual(0);
  });

  it('should rpop values one by one regardless of lpush order', async () => {
    const client = new RedisClientMock();
    const obj = { kek: 1, lol: '2' };
    const promises = [client.rPop('q1'), client.rPop('q2'), client.rPop('q3'), client.rPop('q1')];

    client
      .lPush('q1', obj)
      .then(() => client.lPush('q1', obj))
      .then(() => client.lPush('q2', obj))
      .then(() => client.lPush('q3', obj));

    expect(await Promise.all(promises)).toEqual([obj, obj, obj, obj]);
  });
});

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
import { GuestSessions } from './GuestSessions';
import { RedisClientMock } from '../util/RedisClient';
import { guestIdBoundary, isGuestId } from '../../../Common/guests';

it('allocates disjoint, authenticated guest identities across server instances and stores only a hashed token key', async () => {
  const redis = new RedisClientMock();
  const writes = vi.spyOn(redis, 'set');
  const expires = vi.spyOn(redis, 'expire');
  const first = await new GuestSessions(redis).create();
  const second = await new GuestSessions(redis).create();
  expect(isGuestId(first.personId)).toBe(true);
  expect(first.personId).not.toBe(second.personId);
  expect(first.authToken).toMatch(/^guest:[a-f0-9]{64}$/);
  const credentialWrite = writes.mock.calls.find(([, value]) => value === first.personId)!;
  expect(credentialWrite[0]).not.toContain(first.authToken);
  expect(await new GuestSessions(redis).authorize(first.personId, first.authToken)).toBe(true);
  expect(await new GuestSessions(redis).authorize(second.personId, first.authToken)).toBe(false);
  expect(expires).toHaveBeenLastCalledWith(credentialWrite[0], 30 * 24 * 60 * 60);
  await redis.remove(credentialWrite[0]);
  expect(await new GuestSessions(redis).authorize(first.personId, first.authToken)).toBe(false);
});

it('rejects forged guest identities and never accepts bot or registered IDs', async () => {
  const sessions = new GuestSessions(new RedisClientMock());
  for (const id of [1, 0, -1, guestIdBoundary + 1, -2_147_483_649, 0.1])
    expect(await sessions.authorize(id, 'guest:' + 'a'.repeat(64))).toBe(false);
  for (const token of ['', 'bad', 'guest:xyz', 'guest:' + 'a'.repeat(64)])
    expect(await sessions.authorize(guestIdBoundary - 1, token)).toBe(false);
});

it('keeps guest IDs inside the signed 32-bit wire range', async () => {
  const redis = new RedisClientMock();
  await redis.set('njord:guest:sequence', 2_147_483_648);
  await expect(new GuestSessions(redis).create()).rejects.toThrow('Guest identity range exhausted');
});

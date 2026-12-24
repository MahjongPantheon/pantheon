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

import { makeClientHash, makeHashes, verifyHash } from './auth';

describe('Auth hashing', () => {
  it('should create hash and verify it', async () => {
    const password = 'testpassword';
    const { hash, salt, clientHash } = await makeHashes(password);
    const clientHashVerify = makeClientHash(password, salt);
    expect(clientHashVerify).toEqual(clientHash);
    await verifyHash(clientHash, hash); // should not throw
  });
});

it('rejects an incorrect password', async () => {
  const { hash } = await makeHashes('correct');
  await expect(verifyHash('incorrect', hash)).rejects.toMatchObject({
    code: 'invalid_argument',
    msg: 'Password check failed',
  });
});

it('accepts legacy PHP bcrypt hashes', async () => {
  const { hash, clientHash } = await makeHashes('legacy');
  await expect(verifyHash(clientHash, hash.replace('$2b$', '$2y$'))).resolves.toBeUndefined();
});

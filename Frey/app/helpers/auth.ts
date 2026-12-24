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

import bcrypt from 'bcrypt';
import { sha1, sha384 } from './crypto';
import { InvalidInputError } from './errors';

export const makeClientHash = (password: string, salt: string) => {
  return sha384(password + salt);
};

export const verifyHash = async (clientHash: string, authHash: string) => {
  authHash = authHash.replace('$2y$', '$2a$');
  return new Promise<void>((resolve, reject) => {
    bcrypt.compare(clientHash, authHash, function (_, res) {
      if (res) {
        resolve();
      } else {
        reject(new InvalidInputError('Password check failed'));
      }
    });
  });
};

export const makeHashes = async (password: string) => {
  const salt = new Date().getUTCMilliseconds().toString();
  const saltHashed = sha1(salt);
  const clientHash = makeClientHash(password, saltHashed);
  return bcrypt.hash(clientHash, 2).then((hash) => {
    return { hash, salt: saltHashed, clientHash };
  });
};

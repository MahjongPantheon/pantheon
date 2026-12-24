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

import * as Frey from 'tsclients/proto/frey.pb';
import { client } from 'twirpscript';
import { readFile } from 'fs/promises';
import { v4 } from 'uuid';

export async function createUser(frey: typeof Frey, email: string, roninId?: string) {
  const adminCreds = await getAdminCreds();
  const result = await frey.CreateAccount(
    {
      city: 'testcity',
      country: 'testcountry',
      email,
      password: '123456',
      phone: '123321',
      tenhouId: 'sometenhou',
      title: 'Test Account',
      roninId,
    },
    {
      headers: { 'x-current-person-id': adminCreds.id.toString(), 'x-auth-token': adminCreds.hash },
    }
  );

  return frey
    .Authorize({
      email,
      password: '123456',
    })
    .then((auth) => ({
      createdId: result.personId,
      personId: auth.personId,
      authToken: auth.authToken,
    }));
}

export function makeFreyClient() {
  client.baseURL = 'http://localhost:4304';
  client.prefix = '/v2';
  return Frey;
}

export function makeUniqueEmail() {
  return v4() + '@test.com';
}

export async function getAdminCreds() {
  const json = await readFile('/tmp/admin_creds.json', { encoding: 'utf8' });
  return JSON.parse(json) as { id: number; hash: string };
}

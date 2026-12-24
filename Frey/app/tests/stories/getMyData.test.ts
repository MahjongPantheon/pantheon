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

import { createUser, makeFreyClient, makeUniqueEmail } from '../helpers';
import { InvalidInputError, NotFoundError } from '../../helpers/errors';

describe('Get my data', () => {
  const frey = makeFreyClient();

  it('should get own data', async () => {
    const email = makeUniqueEmail();
    const authData = await createUser(frey, email);
    return expect(
      frey.Me(
        { personId: authData.personId, authToken: authData.authToken },
        {
          headers: {
            'x-current-person-id': authData.personId.toString(),
            'x-auth-token': authData.authToken,
          },
        }
      )
    ).resolves.toMatchObject({
      city: 'testcity',
      country: 'testcountry',
      email,
      hasAvatar: false,
      personId: authData.personId,
      phone: '123321',
      tenhouId: 'sometenhou',
      title: 'Test Account',
    });
  });

  it('should not get own data with wrong auth hash', async () => {
    const email = makeUniqueEmail();
    const authData2 = await createUser(frey, email);
    return expect(
      frey.Me(
        {},
        {
          headers: {
            'x-current-person-id': authData2.personId.toString(),
            'x-auth-token': 'wrong_hash',
          },
        }
      )
    ).rejects.toEqual(new InvalidInputError('Password check failed'));
  });

  it('should not get data of non-existing user', async () => {
    const email = makeUniqueEmail();
    const authData = await createUser(frey, email);
    return expect(
      frey.Me(
        {},
        {
          headers: {
            'x-current-person-id': '100500',
            'x-auth-token': authData.authToken,
          },
        }
      )
    ).rejects.toEqual(new NotFoundError('Person is not known to the system'));
  });
});

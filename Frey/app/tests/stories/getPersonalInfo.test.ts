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

import { createUser, getAdminCreds, makeFreyClient, makeUniqueEmail } from '../helpers';
import { InvalidInputError } from '../../helpers/errors';

describe('Get personal data', () => {
  const frey = makeFreyClient();

  it('should get personal data by regular user', async () => {
    const email = makeUniqueEmail();
    const authData = await createUser(frey, email);
    return expect(
      frey.GetPersonalInfo(
        { ids: [authData.personId] },
        {
          headers: {
            'x-current-person-id': authData.personId.toString(),
            'x-auth-token': authData.authToken,
          },
        }
      )
    ).resolves.toMatchObject({
      people: [
        {
          city: 'testcity',
          country: 'testcountry',
          email: expect.any(String),
          hasAvatar: false,
          id: authData.personId,
          phone: expect.any(String),
          tenhouId: 'sometenhou',
          title: 'Test Account',
        },
      ],
    });
  });

  it('should get empty data by regular user for non-existing user', async () => {
    const email = makeUniqueEmail();
    const authData = await createUser(frey, email);
    return expect(
      frey.GetPersonalInfo(
        { ids: [100500] },
        {
          headers: {
            'x-current-person-id': authData.personId.toString(),
            'x-auth-token': authData.authToken,
          },
        }
      )
    ).resolves.toEqual({
      people: [],
    });
  });

  it('should get personal data by superadmin', async () => {
    const adminCreds = await getAdminCreds();
    const email = makeUniqueEmail();
    const authData = await createUser(frey, email);
    return expect(
      frey.GetPersonalInfo(
        { ids: [authData.personId] },
        {
          headers: {
            'x-current-person-id': adminCreds.id.toString(),
            'x-auth-token': adminCreds.hash,
          },
        }
      )
    ).resolves.toMatchObject({
      people: [
        {
          city: 'testcity',
          country: 'testcountry',
          email,
          hasAvatar: false,
          id: authData.personId,
          phone: '123321',
          tenhouId: 'sometenhou',
          title: 'Test Account',
        },
      ],
    });
  });

  it('should not get personal data by superadmin with wrong hash', async () => {
    const email = makeUniqueEmail();
    const authData = await createUser(frey, email);
    const adminCreds = await getAdminCreds();
    return expect(
      frey.GetPersonalInfo(
        { ids: [authData.personId] },
        {
          headers: {
            'x-current-person-id': adminCreds.id.toString(),
            'x-auth-token': 'wrong_hash',
          },
        }
      )
    ).rejects.toEqual(new InvalidInputError('Password check failed'));
  });
});

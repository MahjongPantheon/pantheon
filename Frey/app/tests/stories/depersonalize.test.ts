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

// DepersonalizeAccount;
import { createUser, makeFreyClient, makeUniqueEmail } from '../helpers';
import { ActionNotAllowedError, InvalidInputError, NotFoundError } from '../../helpers/errors';

describe('Depersonalize', () => {
  const frey = makeFreyClient();

  it('should depersonalize existing user', async () => {
    const email = makeUniqueEmail();
    const authData = await createUser(frey, email);
    await expect(
      frey.DepersonalizeAccount(
        {},
        {
          headers: {
            'x-current-person-id': authData.personId.toString(),
            'x-auth-token': authData.authToken,
          },
        }
      )
    ).resolves.toMatchObject({ success: true });
    return expect(frey.GetPersonalInfo({ ids: [authData.personId] })).resolves.toMatchObject({
      people: [
        {
          city: '',
          country: '',
          email: '',
          hasAvatar: false,
          msAccountId: 0,
          msNickname: '',
          notifications: '',
          phone: '',
          telegramId: '',
          tenhouId: '',
          title: expect.stringContaining('[Deleted account '),
        },
      ],
    });
  });

  it('should not depersonalize existing user with wrong hash', async () => {
    const email = makeUniqueEmail();
    const authData = await createUser(frey, email);
    await expect(
      frey.DepersonalizeAccount(
        {},
        {
          headers: {
            'x-current-person-id': authData.personId.toString(),
            'x-auth-token': 'wrong_hash',
          },
        }
      )
    ).rejects.toEqual(new InvalidInputError('Password check failed'));
  });

  it('should not run depersonalize without authorization', async () => {
    await expect(frey.DepersonalizeAccount({})).rejects.toEqual(
      new ActionNotAllowedError('Should be logged in to depersonalize')
    );
  });

  it('should not run depersonalize for non-existing-user', async () => {
    await expect(
      frey.DepersonalizeAccount(
        {},
        {
          headers: {
            'x-current-person-id': '100500',
            'x-auth-token': 'wrong_hash',
          },
        }
      )
    ).rejects.toEqual(new NotFoundError('Person not found in database'));
  });
});

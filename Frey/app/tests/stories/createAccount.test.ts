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

import { ActionNotAllowedError, ExistsError } from '../../helpers/errors';
import { createUser, makeFreyClient, makeUniqueEmail } from '../helpers';

describe('Create Account', () => {
  const frey = makeFreyClient();

  it('should not create new account from api without bootstrap', () => {
    const email = makeUniqueEmail();
    return expect(
      frey.CreateAccount({
        city: 'testcity',
        country: 'testcountry',
        email,
        password: '123456',
        phone: '',
        tenhouId: '',
        title: 'Test Account',
      })
    ).rejects.toEqual(new ActionNotAllowedError('This action is not allowed'));
  });

  it('should login with created account', async () => {
    const email = makeUniqueEmail();
    const authData = await createUser(frey, email);
    expect(authData.personId).toEqual(authData.createdId);
    expect(authData.authToken).toBeTruthy();
  });

  it('should not create another account with same email', async () => {
    const email = makeUniqueEmail();
    await createUser(frey, email);
    return expect(createUser(frey, email)).rejects.toEqual(
      new ExistsError('This account is already registered')
    );
  });
});
